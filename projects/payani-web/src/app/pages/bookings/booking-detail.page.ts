import { Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import {
  BookingApi,
  BookingResponse,
  BookingStatus,
  CancellationQuote,
  PassengerStatus,
  PaymentMethod,
  PaymentState,
} from '@payani/shared/api/booking-api';
import { errorText } from '../../core/errors';
import { canPay } from '../../core/hire';
import {
  bookingStatusKey,
  bookingStatusTone,
  paymentMethodKey,
  paymentStateKey,
  tripTypeKey,
} from '../../core/labels';
import { LanguageService } from '../../core/language.service';
import { displayPhone } from '../../core/phone';
import { pageSeo } from '../../core/seo.service';
import { Badge } from '../../shared/badge';
import { LkDatePipe, MoneyPipe } from '../../shared/format.pipes';
import { QrCode } from '../../shared/qr-code';
import { RefundRules } from '../../shared/refund-rules';
import { StateMessage } from '../../shared/state-message';
import { ok } from '../../core/resource';

/** One booking: trip, QR tickets, payment, cancelling with the refund shown first, and rating the trip. */
@Component({
  selector: 'pw-booking-detail-page',
  imports: [
    TranslatePipe,
    FormsModule,
    RouterLink,
    LkDatePipe,
    MoneyPipe,
    StateMessage,
    Badge,
    QrCode,
    RefundRules,
  ],
  templateUrl: './booking-detail.page.html',
  styleUrl: './booking-detail.page.scss',
})
export class BookingDetailPage {
  protected readonly ok = ok;
  private readonly api = inject(BookingApi);
  private readonly translate = inject(TranslateService);
  protected readonly language = inject(LanguageService);

  readonly bookingId = input.required<string>();
  /** ?fresh=1 right after booking or paying. */
  readonly fresh = input<string>();

  private readonly cancelDialog = viewChild<ElementRef<HTMLDialogElement>>('cancelDialog');

  protected readonly booking = rxResource({
    params: () => this.bookingId(),
    stream: ({ params }) => this.api.getBookingsByBookingId(params),
  });
  protected readonly error = computed(() =>
    this.booking.error() && !this.booking.hasValue()
      ? errorText(this.booking.error(), this.translate)
      : null,
  );
  protected readonly payable = computed(() => {
    const booking = ok(this.booking);
    return !!booking && booking.paymentMethod === PaymentMethod.PayHere && canPay(booking);
  });
  protected readonly cancellable = computed(() => {
    const status = ok(this.booking)?.status;
    return status === BookingStatus.Confirmed || status === BookingStatus.Pending;
  });

  protected readonly cancelQuote = signal<CancellationQuote | null>(null);
  protected readonly cancelReason = signal('');
  protected readonly cancelReasons = [
    'cancel.reasonPlans',
    'cancel.reasonOtherTrip',
    'cancel.reasonMistake',
  ];
  protected readonly busy = signal(false);
  protected readonly actionError = signal<string | null>(null);

  protected readonly rating = signal(0);
  protected readonly comment = signal('');
  protected readonly reviewError = signal<string | null>(null);

  protected readonly Confirmed = BookingStatus.Confirmed;
  protected readonly Pending = BookingStatus.Pending;
  protected readonly Cancelled = BookingStatus.Cancelled;
  protected readonly Boarded = PassengerStatus.Boarded;
  protected readonly CashDue = PaymentState.CashDue;
  protected readonly PayHere = PaymentMethod.PayHere;
  protected readonly stars = [1, 2, 3, 4, 5];
  protected readonly bookingStatusKey = bookingStatusKey;
  protected readonly bookingStatusTone = bookingStatusTone;
  protected readonly paymentStateKey = paymentStateKey;
  protected readonly paymentMethodKey = paymentMethodKey;
  protected readonly tripTypeKey = tripTypeKey;
  protected readonly displayPhone = displayPhone;

  constructor() {
    pageSeo((translate) => ({
      title: `${translate.instant('booking.title')} ${ok(this.booking)?.reference ?? ''}`.trim(),
      description: '',
      path: '/bookings',
      noIndex: true,
    }));
  }

  protected openCancel(): void {
    this.actionError.set(null);
    this.cancelReason.set(this.translate.instant(this.cancelReasons[0]!));
    this.busy.set(true);
    this.api.getBookingsByBookingIdCancellationQuote(this.bookingId()).subscribe({
      next: (quote) => {
        this.busy.set(false);
        this.cancelQuote.set(quote);
        this.cancelDialog()?.nativeElement.showModal();
      },
      error: (failure: unknown) => {
        this.busy.set(false);
        this.actionError.set(errorText(failure, this.translate));
      },
    });
  }

  protected closeCancel(): void {
    this.cancelDialog()?.nativeElement.close();
  }

  protected confirmCancel(): void {
    const reason = this.cancelReason().trim() || this.translate.instant(this.cancelReasons[0]!);
    this.busy.set(true);
    this.api.postBookingsByBookingIdCancel(this.bookingId(), { reason }).subscribe({
      next: (booking) => this.done(booking),
      error: (failure: unknown) => {
        this.busy.set(false);
        this.closeCancel();
        this.actionError.set(errorText(failure, this.translate));
      },
    });
  }

  protected sendReview(): void {
    if (this.rating() < 1) {
      this.reviewError.set(this.translate.instant('review.pickStars'));
      return;
    }
    const comment = this.comment().trim();
    this.busy.set(true);
    this.reviewError.set(null);
    this.api
      .postBookingsByBookingIdReview(this.bookingId(), {
        rating: this.rating(),
        comment: comment === '' ? undefined : comment.slice(0, 1000),
      })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.booking.reload();
        },
        error: (failure: unknown) => {
          this.busy.set(false);
          this.reviewError.set(errorText(failure, this.translate));
        },
      });
  }

  private done(booking: BookingResponse): void {
    this.busy.set(false);
    this.closeCancel();
    this.booking.set(booking);
  }
}
