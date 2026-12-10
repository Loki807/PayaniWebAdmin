import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TripApi, TripDetail, TripListItem, TripStatus } from '@payani/shared/api/trip-api';
import { AuthService } from '../../core/auth.service';
import {
  enumOptions,
  toIsoDate,
  tripStatusKey,
  tripStatusSeverity,
  tripTypeKey,
} from '../../core/labels';
import { NotifyService } from '../../core/notify.service';
import { Can } from '../../core/roles';
import { ReasonDialog } from '../../shared/reason-dialog';
import { OperationsLookups } from './operations-filters';

const SriLankaTimeZone = '+0530';

/** Trips made from schedules: filter, open a trip, cancel it, or make trips for the coming days. */
@Component({
  selector: 'pa-trips',
  imports: [
    DatePipe,
    DecimalPipe,
    FormsModule,
    TranslatePipe,
    ButtonModule,
    DatePickerModule,
    DialogModule,
    InputNumberModule,
    SelectModule,
    TableModule,
    TagModule,
    ReasonDialog,
  ],
  providers: [OperationsLookups],
  templateUrl: './trips.page.html',
})
export class TripsPage implements OnInit {
  private readonly api = inject(TripApi);
  private readonly notify = inject(NotifyService);
  private readonly changes = inject(ChangeDetectorRef);
  protected readonly lookups = inject(OperationsLookups);
  protected readonly canOperate = inject(AuthService).hasAnyRole(Can.operate);
  protected readonly statusKey = tripStatusKey;
  protected readonly statusSeverity = tripStatusSeverity;
  protected readonly typeKey = tripTypeKey;
  protected readonly statusOptions = enumOptions(TripStatus, 'enums.tripStatus');
  protected readonly timeZone = SriLankaTimeZone;

  /** ?scheduleId= from the schedules page. */
  readonly scheduleId = input<string>();

  protected readonly trips = signal<TripListItem[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly detail = signal<TripDetail | null>(null);

  protected dates: Date[] = [];
  protected status: TripStatus | null = null;
  protected routeId: string | null = null;
  protected ownerId: string | null = null;
  protected first = 0;
  protected pageSize = 25;

  protected detailOpen = false;
  protected cancelOpen = false;
  protected cancelTarget: TripListItem | null = null;

  protected generateOpen = false;
  protected generateFrom: Date = new Date();
  protected generateDays = 30;
  protected readonly generating = signal(false);

  ngOnInit(): void {
    const today = new Date();
    const end = new Date(today);
    end.setDate(end.getDate() + 6);
    this.dates = [today, end];
  }

  protected load(event?: TableLazyLoadEvent): void {
    if (event) {
      this.first = event.first ?? 0;
      this.pageSize = event.rows ?? this.pageSize;
    }

    const [from, to] = this.dates;
    this.loading.set(true);
    this.api
      .getAdminTrips(
        from ? toIsoDate(from) : undefined,
        to ? toIsoDate(to) : from ? toIsoDate(from) : undefined,
        this.status ?? undefined,
        this.routeId ?? undefined,
        this.ownerId ?? undefined,
        this.scheduleId(),
        Math.floor(this.first / this.pageSize) + 1,
        this.pageSize,
      )
      .subscribe({
        next: (result) => {
          this.trips.set(result.items);
          this.total.set(result.totalCount);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.loading.set(false);
          this.notify.error(error);
        },
      });
  }

  protected filter(): void {
    if (this.dates.length === 2 && !this.dates[1]) {
      return;
    }

    this.first = 0;
    this.load();
  }

  protected open(trip: TripListItem): void {
    this.detail.set(null);
    this.detailOpen = true;
    this.api.getAdminTripsByTripId(trip.id).subscribe({
      next: (detail) => this.detail.set(detail),
      error: (error: unknown) => {
        this.detailOpen = false;
        this.changes.markForCheck();
        this.notify.error(error);
      },
    });
  }

  protected askCancel(trip: TripListItem): void {
    this.cancelTarget = trip;
    this.cancelOpen = true;
  }

  protected cancel(reason: string): void {
    const trip = this.cancelTarget;
    if (!trip) {
      return;
    }

    this.api.postAdminTripsByTripIdCancel(trip.id, { reason }).subscribe({
      next: () => {
        this.notify.success('trips.cancelled');
        this.load();
      },
      error: (error: unknown) => this.notify.error(error),
    });
  }

  protected canCancel(trip: TripListItem): boolean {
    return (
      this.canOperate &&
      (trip.status === TripStatus.Scheduled || trip.status === TripStatus.Boarding)
    );
  }

  protected generate(): void {
    this.generating.set(true);
    this.api
      .postAdminTripsGenerate({
        fromDate: toIsoDate(this.generateFrom),
        days: this.generateDays,
        scheduleId: this.scheduleId(),
      })
      .subscribe({
        next: (result) => {
          this.generating.set(false);
          this.generateOpen = false;
          this.notify.success('trips.generated', {
            count: result.tripsCreated,
            from: result.fromDate,
            to: result.toDate,
          });
          this.load();
        },
        error: (error: unknown) => {
          this.generating.set(false);
          this.notify.error(error);
        },
      });
  }

  protected stopName(detail: TripDetail, stopId: string): string {
    return detail.stops.find((stop) => stop.stop.id === stopId)?.stop.name ?? stopId;
  }
}
