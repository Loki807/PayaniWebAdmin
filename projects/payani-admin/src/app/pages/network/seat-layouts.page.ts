import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import {
  SeatCellRequest,
  SeatLayoutResponse,
  SeatType,
  TripApi,
  VehicleType,
} from '@payani/shared/api/trip-api';
import { AuthService } from '../../core/auth.service';
import { enumOptions, vehicleTypeKey } from '../../core/labels';
import { NotifyService } from '../../core/notify.service';
import { Can } from '../../core/roles';

/** A cell drawn in the layout grid: a seat, the driver, a door or an aisle. Empty cells have no entry. */
interface Cell {
  type: SeatType;
  label: string;
  isWindow: boolean;
  ladiesOnly: boolean;
}

/** Seat layouts shared by all owners: rows × columns per deck, with seats, aisle, door and driver cells. */
@Component({
  selector: 'pa-seat-layouts',
  imports: [
    FormsModule,
    TranslatePipe,
    ButtonModule,
    CheckboxModule,
    DialogModule,
    InputNumberModule,
    InputTextModule,
    SelectModule,
    SelectButtonModule,
  ],
  templateUrl: './seat-layouts.page.html',
  styleUrl: './seat-layouts.page.scss',
})
export class SeatLayoutsPage {
  private readonly api = inject(TripApi);
  private readonly notify = inject(NotifyService);
  protected readonly canOperate = inject(AuthService).hasAnyRole(Can.operate);
  protected readonly SeatType = SeatType;
  protected readonly vehicleTypeKey = vehicleTypeKey;
  protected readonly vehicleOptions = enumOptions(VehicleType, 'enums.vehicleType');
  protected readonly brushOptions = enumOptions(SeatType, 'enums.seatType').concat({
    label: 'layouts.empty',
    value: 0,
  });

  protected readonly layouts = signal<SeatLayoutResponse[]>([]);
  protected readonly selected = signal<SeatLayoutResponse | null>(null);

  protected dialog = false;
  protected name = '';
  protected vehicleType = VehicleType.Bus;
  protected readonly rows = signal(10);
  protected readonly columns = signal(5);
  protected readonly decks = signal(1);
  protected brush: number = SeatType.Standard;
  /** Cells keyed by "deck:row:column". */
  protected readonly cells = signal(new Map<string, Cell>());
  protected readonly seatCount = computed(
    () => [...this.cells().values()].filter((cell) => this.isSeat(cell.type)).length,
  );

  constructor() {
    this.load();
  }

  protected load(): void {
    this.api.getAdminSeatLayouts().subscribe({
      next: (layouts) => {
        this.layouts.set(layouts);
        const current = this.selected();
        this.selected.set(
          layouts.find((layout) => layout.id === current?.id) ?? layouts[0] ?? null,
        );
      },
      error: (error: unknown) => this.notify.error(error),
    });
  }

  protected range(count: number): number[] {
    return Array.from({ length: count }, (_, index) => index + 1);
  }

  protected isSeat(type: SeatType): boolean {
    return type === SeatType.Standard || type === SeatType.Sleeper;
  }

  /** The saved cell at a position of the selected layout. */
  protected savedCell(layout: SeatLayoutResponse, deck: number, row: number, column: number) {
    return layout.cells.find(
      (cell) => cell.deck === deck && cell.row === row && cell.column === column,
    );
  }

  protected newLayout(copyFrom?: SeatLayoutResponse): void {
    const cells = new Map<string, Cell>();
    if (copyFrom) {
      this.name = `${copyFrom.name} (copy)`;
      this.vehicleType = copyFrom.vehicleType;
      this.rows.set(copyFrom.rows);
      this.columns.set(copyFrom.columns);
      this.decks.set(copyFrom.decks);
      for (const cell of copyFrom.cells) {
        cells.set(this.key(cell.deck, cell.row, cell.column), {
          type: cell.seatType,
          label: cell.seatNumber,
          isWindow: cell.isWindow,
          ladiesOnly: cell.ladiesOnly,
        });
      }
    } else {
      this.name = '';
      this.vehicleType = VehicleType.Bus;
      this.rows.set(10);
      this.columns.set(5);
      this.decks.set(1);
    }

    this.cells.set(cells);
    this.brush = SeatType.Standard;
    this.dialog = true;
  }

  protected cellAt(deck: number, row: number, column: number): Cell | undefined {
    return this.cells().get(this.key(deck, row, column));
  }

  /** Paints a cell with the chosen brush; painting a seat gives it the next free number. */
  protected paint(deck: number, row: number, column: number): void {
    const cells = new Map(this.cells());
    const key = this.key(deck, row, column);
    if (this.brush === 0) {
      cells.delete(key);
    } else {
      const type = this.brush as SeatType;
      cells.set(key, {
        type,
        label: this.isSeat(type) ? this.nextLabel(cells) : SeatType[type].charAt(0),
        isWindow: this.isSeat(type) && (column === 1 || column === this.columns()),
        ladiesOnly: false,
      });
    }

    this.cells.set(cells);
  }

  /** Fills every cell: seats on both sides of an aisle column in the middle, the driver at the front right. */
  protected autoFill(): void {
    const cells = new Map<string, Cell>();
    const aisle = this.columns() >= 4 ? Math.ceil(this.columns() / 2) : 0;
    let number = 1;
    for (const deck of this.range(this.decks())) {
      for (const row of this.range(this.rows())) {
        for (const column of this.range(this.columns())) {
          const key = this.key(deck, row, column);
          if (deck === 1 && row === 1 && column === this.columns()) {
            cells.set(key, {
              type: SeatType.Driver,
              label: 'D',
              isWindow: false,
              ladiesOnly: false,
            });
          } else if (deck === 1 && row === 1 && column === 1) {
            cells.set(key, {
              type: SeatType.Door,
              label: 'Door',
              isWindow: false,
              ladiesOnly: false,
            });
          } else if (column === aisle && row !== this.rows()) {
            cells.set(key, {
              type: SeatType.Aisle,
              label: 'A',
              isWindow: false,
              ladiesOnly: false,
            });
          } else if (row > 1) {
            cells.set(key, {
              type: SeatType.Standard,
              label: `${number++}`,
              isWindow: column === 1 || column === this.columns(),
              ladiesOnly: false,
            });
          }
        }
      }
    }

    this.cells.set(cells);
  }

  protected resize(): void {
    const cells = new Map(
      [...this.cells()].filter(([key]) => {
        const [deck, row, column] = key.split(':').map(Number);
        return deck <= this.decks() && row <= this.rows() && column <= this.columns();
      }),
    );
    this.cells.set(cells);
  }

  protected save(): void {
    const cells: SeatCellRequest[] = [...this.cells()].map(([key, cell]) => {
      const [deck, row, column] = key.split(':').map(Number);
      return {
        label: cell.label,
        row,
        column,
        deck,
        seatType: cell.type,
        isWindow: cell.isWindow,
        ladiesOnly: cell.ladiesOnly,
      };
    });
    this.api
      .postAdminSeatLayouts({
        name: this.name,
        vehicleType: this.vehicleType,
        rows: this.rows(),
        columns: this.columns(),
        decks: this.decks(),
        cells,
      })
      .subscribe({
        next: (layout) => {
          this.dialog = false;
          this.notify.success('common.saved');
          this.selected.set(layout);
          this.load();
        },
        error: (error: unknown) => this.notify.error(error),
      });
  }

  private key(deck: number, row: number, column: number): string {
    return `${deck}:${row}:${column}`;
  }

  private nextLabel(cells: Map<string, Cell>): string {
    const used = new Set([...cells.values()].map((cell) => cell.label));
    let number = 1;
    while (used.has(`${number}`)) {
      number++;
    }

    return `${number}`;
  }
}
