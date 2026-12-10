import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { BookingApi, BookingStatus } from '@payani/shared/api/booking-api';
import { errorText } from '../../core/errors';
import { pageSeo } from '../../core/seo.service';
import { StateMessage } from '../../shared/state-message';
import { ok } from '../../core/resource';

const pollEveryMs = 3000;
/** PayHere tells Payment Service within seconds; after two minutes stop asking and say what to do. */
const giveUpAfterMs = 120_000;

/** PayHere's return page: waits for the payment to confirm the booking, then shows the tickets. */
@Component({
  selector: 'pw-payment-done-page',
  imports: [TranslatePipe, RouterLink, StateMessage],
  template: `
    <div class="container page narrow">
      @if (loadError(); as message) {
        <pw-state [error]="message" (retry)="booking.reload()" />
      } @else if (status() === Cancelled || status() === Expired) {
        <div class="card center">
          <h1>{{ 'pay.notConfirmedTitle' | translate }}</h1>
          <p class="muted">{{ 'booking.unpaidExpired' | translate }}</p>
          <a class="button" [routerLink]="['/bookings', bookingId()]">{{
            'pay.viewBooking' | translate
          }}</a>
        </div>
      } @else if (gaveUp()) {
        <div class="card center">
          <h1>{{ 'booking.waitingTitle' | translate }}</h1>
          <p class="muted">{{ 'pay.slow' | translate }}</p>
          <a class="button" [routerLink]="['/bookings', bookingId()]">{{
            'pay.viewBooking' | translate
          }}</a>
        </div>
      } @else {
        <div class="card center">
          <span class="spinner" aria-hidden="true"></span>
          <h1>{{ 'booking.waitingTitle' | translate }}</h1>
          <p class="muted">{{ 'booking.waitingMessage' | translate }}</p>
        </div>
      }
    </div>
  `,
  styles: `
    .center {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 0.5rem;
      padding: 2.5rem 1rem;
    }
  `,
})
export class PaymentDonePage {
  protected readonly ok = ok;
  private readonly api = inject(BookingApi);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);

  readonly bookingId = input.required<string>();

  protected readonly Cancelled = BookingStatus.Cancelled;
  protected readonly Expired = BookingStatus.Expired;
  protected readonly gaveUp = signal(false);

  protected readonly booking = rxResource({
    params: () => this.bookingId(),
    stream: ({ params }) => this.api.getBookingsByBookingId(params),
  });
  protected readonly status = computed(() => ok(this.booking)?.status);
  protected readonly loadError = computed(() =>
    this.booking.error() && !this.booking.hasValue()
      ? errorText(this.booking.error(), this.translate)
      : null,
  );

  constructor() {
    const started = Date.now();
    const timer = setInterval(() => {
      const status = this.status();
      if (status === BookingStatus.Confirmed || status === BookingStatus.Completed) {
        clearInterval(timer);
        void this.router.navigate(['/bookings', this.bookingId()], {
          queryParams: { fresh: 1 },
          replaceUrl: true,
        });
      } else if (status === BookingStatus.Cancelled || status === BookingStatus.Expired) {
        clearInterval(timer);
      } else if (Date.now() - started > giveUpAfterMs) {
        clearInterval(timer);
        this.gaveUp.set(true);
      } else if (!this.booking.isLoading()) {
        this.booking.reload();
      }
    }, pollEveryMs);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));

    pageSeo((translate) => ({
      title: translate.instant('booking.waitingTitle'),
      description: '',
      path: '/booking',
      noIndex: true,
    }));
  }
}
