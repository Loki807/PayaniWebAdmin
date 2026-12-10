import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { BookingApi, BookingStatus, PaymentMethod } from '@payani/shared/api/booking-api';
import { PaymentApi } from '@payani/shared/api/payment-api';
import { retry, throwError, timer } from 'rxjs';
import { clock } from '../../core/checkout-store';
import { errorText, hasCode } from '../../core/errors';
import { canPay } from '../../core/hire';
import { LanguageService } from '../../core/language.service';
import { postToPayHere } from '../../core/payhere';
import { pageSeo } from '../../core/seo.service';
import { LkDatePipe, MoneyPipe } from '../../shared/format.pipes';
import { StateMessage } from '../../shared/state-message';
import { ok } from '../../core/resource';

/**
 * Card payment for a booking. Coming from checkout (?start=1) it goes straight to PayHere. PayHere's cancel link also
 * lands here: then the customer sees the booking and can try again while the seats are still held.
 */
@Component({
  selector: 'pw-payment-page',
  imports: [TranslatePipe, RouterLink, LkDatePipe, MoneyPipe, StateMessage],
  template: `
    <div class="container page narrow">
      <h1>{{ 'pay.title' | translate }}</h1>
      <pw-state
        [loading]="booking.isLoading() || redirecting()"
        [loadingText]="'pay.opening' | translate"
        [error]="loadError()"
        (retry)="booking.reload()"
      />
      @if (!booking.isLoading() && !redirecting()) {
        @if (ok(booking); as current) {
          <section class="card">
            <h2>{{ current.fromStopName }} → {{ current.toStopName }}</h2>
            <p class="muted">
              {{ current.operatorName }} ·
              {{ current.departureUtc | lk: 'datetime' : language.current() }}
            </p>
            <p>
              {{ 'booking.reference' | translate }}: <strong>{{ current.reference }}</strong> ·
              {{ 'checkout.total' | translate }}:
              <strong>{{ current.totalAmount | money: current.currency }}</strong>
            </p>
          </section>

          @if (current.status === Confirmed || current.status === Completed) {
            <div class="alert alert--success">{{ 'pay.alreadyPaid' | translate }}</div>
            <a class="button" [routerLink]="['/bookings', current.id]">{{
              'pay.viewBooking' | translate
            }}</a>
          } @else if (payable()) {
            <div class="alert alert--warning">
              {{ 'booking.unpaidMessage' | translate: { time: clock(secondsLeft()) } }}
            </div>
            @if (startError(); as message) {
              <div class="alert alert--danger" role="alert">
                <strong>{{ 'pay.failedToStart' | translate }}</strong><br />{{ message }}
              </div>
            }
            <div class="row">
              <button type="button" class="button" [disabled]="starting()" (click)="start()">
                {{ 'booking.payNow' | translate }} ·
                {{ current.totalAmount | money: current.currency }}
              </button>
              <a class="button button--ghost" [routerLink]="['/bookings', current.id]">{{
                'pay.viewBooking' | translate
              }}</a>
            </div>
            <p class="muted small">{{ 'pay.secureNote' | translate }}</p>
          } @else {
            <div class="alert alert--danger">{{ 'booking.unpaidExpired' | translate }}</div>
            <a class="button" routerLink="/">{{ 'bookings.findTrip' | translate }}</a>
          }
        }
      }
    </div>
  `,
})
export class PaymentPage {
  protected readonly ok = ok;
  private readonly bookingApi = inject(BookingApi);
  private readonly paymentApi = inject(PaymentApi);
  private readonly translate = inject(TranslateService);
  private readonly document = inject(DOCUMENT);
  protected readonly language = inject(LanguageService);

  readonly bookingId = input.required<string>();
  /** ?start=1: open PayHere at once. */
  readonly autoStart = input<string | undefined>(undefined, { alias: 'start' });

  protected readonly Confirmed = BookingStatus.Confirmed;
  protected readonly Completed = BookingStatus.Completed;
  protected readonly clock = clock;
  protected readonly now = signal(Date.now());
  protected readonly starting = signal(false);
  protected readonly redirecting = signal(false);
  protected readonly startError = signal<string | null>(null);
  private autoStarted = false;

  protected readonly booking = rxResource({
    params: () => this.bookingId(),
    stream: ({ params }) => this.bookingApi.getBookingsByBookingId(params),
  });
  protected readonly loadError = computed(() =>
    this.booking.error() ? errorText(this.booking.error(), this.translate) : null,
  );
  protected readonly payable = computed(() => {
    const booking = ok(this.booking);
    return (
      !!booking &&
      booking.paymentMethod === PaymentMethod.PayHere &&
      canPay(booking, new Date(this.now()))
    );
  });
  protected readonly secondsLeft = computed(() => {
    const expires = ok(this.booking)?.holdExpiresAtUtc;
    return expires ? Math.round((Date.parse(expires) - this.now()) / 1000) : 0;
  });

  constructor() {
    const timer = setInterval(() => this.now.set(Date.now()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));

    effect(() => {
      if (this.autoStart() === '1' && this.payable() && !this.autoStarted) {
        this.autoStarted = true;
        this.start();
      }
    });

    pageSeo((translate) => ({
      title: translate.instant('pay.title'),
      description: '',
      path: '/booking',
      noIndex: true,
    }));
  }

  protected start(): void {
    if (this.starting()) {
      return;
    }
    this.starting.set(true);
    this.startError.set(null);
    this.paymentApi
      .postCheckout({ bookingId: this.bookingId() })
      .pipe(
        // Payment Service learns about a new booking from an event a moment after it is made.
        retry({
          count: 10,
          delay: (failure: unknown) =>
            hasCode(failure, 'payment.booking_not_found') ? timer(800) : throwError(() => failure),
        }),
      )
      .subscribe({
        next: (checkout) => {
          this.redirecting.set(true);
          postToPayHere(this.document, checkout.actionUrl, checkout.fields);
        },
        error: (failure: unknown) => {
          this.starting.set(false);
          this.startError.set(errorText(failure, this.translate));
          this.booking.reload();
        },
      });
  }
}
