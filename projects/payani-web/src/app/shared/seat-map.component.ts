import { Component, inject, input, output } from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { DeckView, SeatView } from '../core/seat-map';

/** The vehicle drawn as a grid of seats. Free seats are buttons; the rest are shown but cannot be picked. */
@Component({
  selector: 'pw-seat-map',
  imports: [TranslatePipe],
  template: `
    <div class="legend" aria-hidden="true">
      <span><i class="seat seat--available"></i>{{ 'seats.available' | translate }}</span>
      <span><i class="seat seat--selected"></i>{{ 'seats.selected' | translate }}</span>
      <span><i class="seat seat--booked"></i>{{ 'seats.taken' | translate }}</span>
      <span
        ><i class="seat seat--available seat--ladies"></i>{{ 'seats.ladiesOnly' | translate }}</span
      >
    </div>
    <div class="decks">
      @for (deck of decks(); track deck.deck) {
        <div class="deck">
          @if (decks().length > 1) {
            <h4>{{ (deck.deck === 1 ? 'seats.lowerDeck' : 'seats.upperDeck') | translate }}</h4>
          }
          <div
            class="grid"
            role="group"
            [attr.aria-label]="'seats.deck' | translate: { deck: deck.deck }"
          >
            @for (row of deck.rows; track $index) {
              <div class="row">
                @for (cell of row; track $index) {
                  @switch (cell.kind) {
                    @case ('seat') {
                      <button
                        type="button"
                        class="seat seat--{{ cell.state }}"
                        [class.seat--ladies]="cell.ladiesOnly"
                        [class.seat--sleeper]="cell.sleeper"
                        [disabled]="cell.state !== 'available' && cell.state !== 'selected'"
                        [attr.aria-pressed]="cell.state === 'selected'"
                        [attr.aria-label]="label(cell)"
                        [title]="label(cell)"
                        (click)="pick.emit(cell)"
                      >
                        {{ cell.seatNumber }}
                      </button>
                    }
                    @case ('driver') {
                      <span class="cell cell--fixed" [title]="'seats.driver' | translate">🛞</span>
                    }
                    @case ('door') {
                      <span class="cell cell--fixed" [title]="'seats.door' | translate">🚪</span>
                    }
                    @default {
                      <span class="cell"></span>
                    }
                  }
                }
              </div>
            }
          </div>
        </div>
      }
    </div>
  `,
  styleUrl: './seat-map.component.scss',
})
export class SeatMap {
  readonly decks = input.required<DeckView[]>();
  readonly pick = output<SeatView>();
  private readonly translate = inject(TranslateService);

  private static readonly stateKeys: Record<string, string> = {
    available: 'seats.available',
    selected: 'seats.selected',
    held: 'seats.held',
    booked: 'seats.booked',
    blocked: 'seats.unavailable',
  };

  /** "Seat 12, Free, Ladies only" for screen readers and the tooltip. */
  protected label(cell: Extract<SeatView, { kind: 'seat' }>): string {
    const parts = [
      this.translate.instant('seats.seat', { seat: cell.seatNumber }),
      this.translate.instant(SeatMap.stateKeys[cell.state] ?? 'seats.unavailable'),
    ];
    if (cell.ladiesOnly) {
      parts.push(this.translate.instant('seats.ladiesOnly'));
    }
    return parts.join(', ');
  }
}
