import { Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { BookingApi } from '@payani/shared/api/booking-api';
import { TripApi, TripType } from '@payani/shared/api/trip-api';
import { AuthService } from '../../core/auth.service';
import { CheckoutStore } from '../../core/checkout-store';
import { errorText, hasCode } from '../../core/errors';
import { tripTypeKey } from '../../core/labels';
import { LanguageService } from '../../core/language.service';
import { SeatView, buildSeatGrid, stillFree, toggleSeat } from '../../core/seat-map';
import { pageSeo } from '../../core/seo.service';
import { LkDatePipe, MoneyPipe } from '../../shared/format.pipes';
import { RefundRules } from '../../shared/refund-rules';
import { SeatMap } from '../../shared/seat-map.component';
import { StateMessage } from '../../shared/state-message';
import { ok } from '../../core/resource';

/** Most seats in one booking; Booking Service enforces the same limit. */
export const maxSeats = 10;
const seatRefreshMs = 20_000;

/** One trip: stops, prices, the seat map (or a seat count for shared vans) and holding the seats. */
@Component({
  selector: 'pw-trip-page',
  imports: [TranslatePipe, RouterLink, LkDatePipe, MoneyPipe, StateMessage, SeatMap, RefundRules],
  templateUrl: './trip.page.html',
  styleUrl: './trip.page.scss',
})
export class TripPage {
  protected readonly ok = ok;
  private readonly tripApi = inject(TripApi);
  private readonly bookingApi = inject(BookingApi);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);
  private readonly auth = inject(AuthService);
  private readonly checkout = inject(CheckoutStore);
  protected readonly language = inject(LanguageService);

  readonly tripId = input.required<string>();
  /** Query parameters: the part of the route the customer travels. */
  readonly from = input<string>();
  readonly to = input<string>();

  protected readonly maxSeats = maxSeats;
  protected readonly selected = signal<string[]>([]);
  protected readonly seatCount = signal(1);
  protected readonly holding = signal(false);
  protected readonly holdError = signal<string | null>(null);

  protected readonly trip = rxResource({
    params: () => ({ id: this.tripId(), lang: this.language.current() }),
    stream: ({ params }) => this.tripApi.getTripsByTripId(params.id, params.lang),
  });
  protected readonly quote = rxResource({
    params: () => ({
      id: this.tripId(),
      from: this.from(),
      to: this.to(),
      lang: this.language.current(),
    }),
    stream: ({ params }) =>
      this.tripApi.getTripsByTripIdQuote(
        params.id,
        params.from || undefined,
        params.to || undefined,
        params.lang,
      ),
  });
  protected readonly seats = rxResource({
    params: () => ({ id: this.tripId(), from: this.from(), to: this.to() }),
    stream: ({ params }) =>
      this.bookingApi.getTripsByTripIdSeats(
        params.id,
        params.from || undefined,
        params.to || undefined,
      ),
  });

  protected readonly loading = computed(
    () =>
      this.trip.isLoading() ||
      this.quote.isLoading() ||
      (this.seats.isLoading() && !this.seats.hasValue()),
  );
  protected readonly error = computed(() => {
    const failure = this.trip.error() ?? this.quote.error() ?? this.seats.error();
    return failure ? errorText(failure, this.translate) : null;
  });
  protected readonly byCount = computed(() => ok(this.quote)?.tripType === TripType.SharedVan);
  protected readonly decks = computed(() => {
    const trip = ok(this.trip);
    const seats = ok(this.seats);
    return trip && seats ? buildSeatGrid(trip.seatLayout, seats.seats, this.selected()) : [];
  });
  protected readonly available = computed(() => ok(this.seats)?.availableSeats ?? 0);
  protected readonly count = computed(() =>
    this.byCount() ? this.seatCount() : this.selected().length,
  );
  protected readonly total = computed(() => {
    const quote = ok(this.quote);
    return quote ? (quote.fare + quote.bookingFeePerSeat) * this.count() : 0;
  });
  protected readonly ladiesOnlyPicked = computed(() => {
    const ladies = new Set(
      (ok(this.quote)?.seats ?? []).filter((seat) => seat.ladiesOnly).map((s) => s.seatNumber),
    );
    return this.selected().some((seat) => ladies.has(seat));
  });

  protected readonly tripTypeKey = tripTypeKey;

  constructor() {
    // Seats change while the customer chooses: refresh the map, and drop picks someone else has taken.
    const timer = setInterval(() => this.seats.reload(), seatRefreshMs);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    effect(() => {
      const seats = ok(this.seats);
      if (seats) {
        const free = stillFree(this.selected(), seats.seats);
        if (free.length !== this.selected().length) {
          this.selected.set(free);
        }
      }
    });

    pageSeo((translate) => {
      const quote = ok(this.quote);
      return quote
        ? {
            title: `${quote.from.name} → ${quote.to.name} · ${quote.operatorName}`,
            description: translate.instant('trip.seoDescription', {
              from: quote.from.name,
              to: quote.to.name,
            }),
            path: `/trip/${this.tripId()}`,
            noIndex: true,
          }
        : null;
    });
  }

  protected pick(seat: SeatView): void {
    const next = toggleSeat(this.selected(), seat, maxSeats);
    if (
      seat.kind === 'seat' &&
      seat.state === 'available' &&
      next.length === this.selected().length
    ) {
      this.holdError.set(this.translate.instant('trip.maxSeats', { max: maxSeats }));
      return;
    }
    this.holdError.set(null);
    this.selected.set(next);
  }

  protected changeCount(delta: number): void {
    const limit = Math.min(maxSeats, this.available());
    this.seatCount.update((count) => Math.min(Math.max(1, count + delta), Math.max(1, limit)));
  }

  protected hold(): void {
    if (!this.auth.isSignedIn()) {
      void this.router.navigate(['/sign-in'], { queryParams: { next: this.router.url } });
      return;
    }
    const quote = ok(this.quote);
    if (!quote || this.count() === 0 || this.holding()) {
      return;
    }

    this.holding.set(true);
    this.holdError.set(null);
    this.bookingApi
      .postHolds(
        {
          tripId: this.tripId(),
          fromStopId: this.from() || undefined,
          toStopId: this.to() || undefined,
          seatNumbers: this.byCount() ? undefined : this.selected(),
          seatCount: this.byCount() ? this.seatCount() : undefined,
        },
        this.language.current(),
      )
      .subscribe({
        next: (held) => {
          this.checkout.start(held, quote);
          void this.router.navigate(['/checkout']);
        },
        error: (failure: unknown) => {
          this.holding.set(false);
          this.holdError.set(errorText(failure, this.translate));
          if (hasCode(failure, 'hold.seats_taken') || hasCode(failure, 'hold.not_enough_seats')) {
            this.seats.reload();
          }
        },
      });
  }

  protected reload(): void {
    this.trip.reload();
    this.quote.reload();
    this.seats.reload();
  }
}
