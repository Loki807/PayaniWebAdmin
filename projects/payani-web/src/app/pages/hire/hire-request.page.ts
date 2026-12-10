import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import {
  BookingApi,
  HireQuoteResponse,
  PaymentMethod,
  TransferDirection,
} from '@payani/shared/api/booking-api';
import { cashAllowed } from '../../core/checkout';
import { errorText } from '../../core/errors';
import { isRequestOpen, openQuotes } from '../../core/hire';
import { hireStatusKey, hireStatusTone, tripTypeKey, vehicleTypeKey } from '../../core/labels';
import { LanguageService } from '../../core/language.service';
import { displayPhone } from '../../core/phone';
import { pageSeo } from '../../core/seo.service';
import { Badge } from '../../shared/badge';
import { LkDatePipe, MoneyPipe } from '../../shared/format.pipes';
import { StateMessage } from '../../shared/state-message';
import { ok } from '../../core/resource';

/** New quotes arrive while the request is open; look again every half minute. */
const refreshMs = 30_000;

/** A hire request: what was asked, the operators' quotes, and accepting one (card or cash). */
@Component({
  selector: 'pw-hire-request-page',
  imports: [TranslatePipe, RouterLink, LkDatePipe, MoneyPipe, StateMessage, Badge],
  templateUrl: './hire-request.page.html',
  styleUrl: './hire-request.page.scss',
})
export class HireRequestPage {
  protected readonly ok = ok;
  private readonly api = inject(BookingApi);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);
  protected readonly language = inject(LanguageService);

  readonly requestId = input.required<string>();

  protected readonly request = rxResource({
    params: () => this.requestId(),
    stream: ({ params }) => this.api.getHireRequestsByRequestId(params),
  });
  protected readonly options = rxResource({ stream: () => this.api.getPaymentOptions() });
  protected readonly error = computed(() =>
    this.request.error() && !this.request.hasValue()
      ? errorText(this.request.error(), this.translate)
      : null,
  );
  protected readonly open = computed(() => {
    const request = ok(this.request);
    return !!request && isRequestOpen(request.status);
  });
  protected readonly quotes = computed(() => openQuotes(ok(this.request)?.quotes ?? []));
  protected readonly methods = signal<Record<string, PaymentMethod>>({});
  protected readonly busy = signal(false);
  protected readonly actionError = signal<string | null>(null);

  protected readonly PayHere = PaymentMethod.PayHere;
  protected readonly Cash = PaymentMethod.CashToDriver;
  protected readonly FromAirport = TransferDirection.FromAirport;
  protected readonly hireStatusKey = hireStatusKey;
  protected readonly hireStatusTone = hireStatusTone;
  protected readonly tripTypeKey = tripTypeKey;
  protected readonly vehicleTypeKey = vehicleTypeKey;
  protected readonly displayPhone = displayPhone;

  constructor() {
    const timer = setInterval(() => {
      if (this.open() && !this.request.isLoading() && !this.busy()) {
        this.request.reload();
      }
    }, refreshMs);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));

    pageSeo((translate) => ({
      title: translate.instant('hire.requestTitle'),
      description: '',
      path: '/hire',
      noIndex: true,
    }));
  }

  /** The ways this quote can be paid: card when PayHere is on, cash when allowed for the amount. */
  protected methodsFor(quote: HireQuoteResponse): PaymentMethod[] {
    const options = ok(this.options);
    if (!options) {
      return [];
    }
    return [
      ...(options.cardEnabled ? [PaymentMethod.PayHere] : []),
      ...(cashAllowed(options, quote.price) ? [PaymentMethod.CashToDriver] : []),
    ];
  }

  protected chosen(quote: HireQuoteResponse): PaymentMethod | undefined {
    const available = this.methodsFor(quote);
    const picked = this.methods()[quote.id];
    return picked !== undefined && available.includes(picked) ? picked : available[0];
  }

  protected choose(quote: HireQuoteResponse, method: PaymentMethod): void {
    this.methods.update((methods) => ({ ...methods, [quote.id]: method }));
  }

  protected accept(quote: HireQuoteResponse): void {
    const paymentMethod = this.chosen(quote);
    if (paymentMethod === undefined || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.actionError.set(null);
    this.api
      .postHireRequestsByRequestIdQuotesByQuoteIdAccept(this.requestId(), quote.id, {
        paymentMethod,
      })
      .subscribe({
        next: (booking) => {
          if (booking.paymentMethod === PaymentMethod.PayHere) {
            void this.router.navigate(['/booking', booking.id, 'payment'], {
              queryParams: { start: 1 },
            });
          } else {
            void this.router.navigate(['/bookings', booking.id], { queryParams: { fresh: 1 } });
          }
        },
        error: (failure: unknown) => {
          this.busy.set(false);
          this.actionError.set(errorText(failure, this.translate));
          this.request.reload();
        },
      });
  }

  protected cancel(): void {
    if (
      !confirm(
        `${this.translate.instant('hire.cancelTitle')}\n${this.translate.instant('hire.cancelMessage')}`,
      )
    ) {
      return;
    }
    this.busy.set(true);
    this.api.postHireRequestsByRequestIdCancel(this.requestId()).subscribe({
      next: (request) => {
        this.busy.set(false);
        this.request.set(request);
      },
      error: (failure: unknown) => {
        this.busy.set(false);
        this.actionError.set(errorText(failure, this.translate));
      },
    });
  }
}
