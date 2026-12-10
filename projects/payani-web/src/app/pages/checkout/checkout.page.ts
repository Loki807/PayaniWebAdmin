import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { BookingApi, PassengerGender, PaymentMethod } from '@payani/shared/api/booking-api';
import { IdentityApi, SavedPassengerResponse } from '@payani/shared/api/identity-api';
import { TripType } from '@payani/shared/api/trip-api';
import { catchError, of } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { CheckoutForm, cashAllowed, checkoutProblems, toBookingRequest } from '../../core/checkout';
import { CheckoutStore, clock } from '../../core/checkout-store';
import { errorText, hasCode } from '../../core/errors';
import { genderKey } from '../../core/labels';
import { LanguageService } from '../../core/language.service';
import { displayPhone } from '../../core/phone';
import { pageSeo } from '../../core/seo.service';
import { LkDatePipe, MoneyPipe } from '../../shared/format.pipes';
import { RefundRules } from '../../shared/refund-rules';
import { ok } from '../../core/resource';

/** Passengers, pickup and drop points, contact, promo code and payment for the held seats. */
@Component({
  selector: 'pw-checkout-page',
  imports: [TranslatePipe, FormsModule, RouterLink, LkDatePipe, MoneyPipe, RefundRules],
  templateUrl: './checkout.page.html',
  styleUrl: './checkout.page.scss',
})
export class CheckoutPage {
  protected readonly ok = ok;
  private readonly bookingApi = inject(BookingApi);
  private readonly identityApi = inject(IdentityApi);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);
  private readonly store = inject(CheckoutStore);
  private readonly document = inject(DOCUMENT);
  protected readonly language = inject(LanguageService);

  protected readonly active = this.store.active;
  protected readonly secondsLeft = signal(0);
  protected readonly expired = computed(() => this.active() !== null && this.secondsLeft() <= 0);
  protected readonly clock = clock;
  protected readonly genders = [
    PassengerGender.Female,
    PassengerGender.Male,
    PassengerGender.Unspecified,
  ];
  protected readonly genderKey = genderKey;
  protected readonly PaymentMethod = PaymentMethod;
  protected readonly SharedVan = TripType.SharedVan;

  protected readonly form: CheckoutForm;
  protected readonly problems = signal<Record<string, string>>({});
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly options = rxResource({
    stream: () => this.bookingApi.getPaymentOptions(),
  });
  protected readonly saved = rxResource({
    stream: () =>
      this.identityApi.getMePassengers().pipe(catchError(() => of<SavedPassengerResponse[]>([]))),
  });

  protected readonly total = computed(() => this.active()?.hold.price.total ?? 0);
  protected readonly cardOn = computed(() => ok(this.options)?.cardEnabled ?? false);
  protected readonly cashOn = computed(() => {
    const options = ok(this.options);
    return options ? cashAllowed(options, this.total()) : false;
  });
  protected readonly ladiesOnlySeats = computed(
    () =>
      new Set(
        (this.active()?.quote.seats ?? [])
          .filter((seat) => seat.ladiesOnly)
          .map((seat) => seat.seatNumber),
      ),
  );

  constructor() {
    const active = this.active();
    const user = inject(AuthService).user();
    const phone = user?.phoneNumber ? displayPhone(user.phoneNumber) : '';
    this.form = {
      passengers: (active?.hold.seatNumbers ?? []).map((seat, index) => ({
        seatNumber: active?.quote.tripType === TripType.SharedVan ? undefined : seat,
        fullName: index === 0 ? (user?.fullName ?? '') : '',
        phoneNumber: index === 0 ? phone : '',
        gender: this.ladiesOnlySeats().has(seat)
          ? PassengerGender.Female
          : PassengerGender.Unspecified,
      })),
      contactName: user?.fullName ?? '',
      contactPhone: phone,
      contactEmail: user?.email ?? '',
      isForSomeoneElse: false,
      pickupPointId: undefined,
      dropPointId: undefined,
      promoCode: '',
      paymentMethod: undefined,
    };

    const tick = () =>
      this.secondsLeft.set(Math.round(((this.active()?.deadline ?? 0) - Date.now()) / 1000));
    tick();
    const timer = setInterval(tick, 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));

    pageSeo((translate) => ({
      title: translate.instant('checkout.title'),
      description: '',
      path: '/checkout',
      noIndex: true,
    }));
  }

  /** Card first when it is on; otherwise cash when allowed. */
  protected method(): PaymentMethod | undefined {
    if (this.form.paymentMethod === PaymentMethod.PayHere && this.cardOn())
      return PaymentMethod.PayHere;
    if (this.form.paymentMethod === PaymentMethod.CashToDriver && this.cashOn())
      return PaymentMethod.CashToDriver;
    if (this.cardOn()) return PaymentMethod.PayHere;
    return this.cashOn() ? PaymentMethod.CashToDriver : undefined;
  }

  protected fillFromSaved(index: number, passengerId: string): void {
    const saved = (ok(this.saved) ?? []).find((item) => item.id === passengerId);
    const passenger = this.form.passengers[index];
    if (!saved || !passenger) {
      return;
    }
    passenger.fullName = saved.fullName;
    passenger.phoneNumber = displayPhone(saved.phoneNumber);
    passenger.gender = saved.gender as number as PassengerGender;
    this.problems.set({});
  }

  protected submit(): void {
    const active = this.active();
    if (!active || this.expired() || this.submitting()) {
      return;
    }

    this.form.paymentMethod = this.method();
    const problems = checkoutProblems(this.form, this.ladiesOnlySeats());
    this.problems.set(problems);
    if (Object.keys(problems).length > 0) {
      this.error.set(this.translate.instant('checkout.fixErrors'));
      this.document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }

    this.submitting.set(true);
    this.error.set(null);
    this.bookingApi.postBookings(toBookingRequest(active.hold.holdId, this.form)).subscribe({
      next: (booking) => {
        this.store.clear();
        if (booking.paymentMethod === PaymentMethod.PayHere) {
          void this.router.navigate(['/booking', booking.id, 'payment'], {
            queryParams: { start: 1 },
          });
        } else {
          void this.router.navigate(['/bookings', booking.id], { queryParams: { fresh: 1 } });
        }
      },
      error: (failure: unknown) => {
        this.submitting.set(false);
        if (hasCode(failure, 'hold.not_found')) {
          this.store.clear();
        }
        this.error.set(errorText(failure, this.translate));
      },
    });
  }

  /** Lets the seats go for others and goes back to the trip. */
  protected release(): void {
    const active = this.active();
    if (!active) {
      return;
    }
    this.bookingApi
      .deleteHoldsByHoldId(active.hold.holdId)
      .pipe(catchError(() => of(undefined)))
      .subscribe(() => {
        this.store.clear();
        void this.router.navigate(['/trip', active.hold.tripId], {
          queryParams: { from: active.quote.from.stopId, to: active.quote.to.stopId },
        });
      });
  }

  protected chooseAgain(): void {
    const active = this.active();
    this.store.clear();
    if (active) {
      void this.router.navigate(['/trip', active.hold.tripId], {
        queryParams: { from: active.quote.from.stopId, to: active.quote.to.stopId },
      });
    } else {
      void this.router.navigate(['/']);
    }
  }
}
