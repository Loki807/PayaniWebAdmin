import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import {
  BookingApi,
  BookingListItem,
  HireRequestResponse,
  MyBookingsScope,
} from '@payani/shared/api/booking-api';
import { catchError, map, of } from 'rxjs';
import { errorText } from '../../core/errors';
import { isRequestOpen, openQuotes } from '../../core/hire';
import {
  bookingStatusKey,
  bookingStatusTone,
  hireStatusKey,
  hireStatusTone,
  tripTypeKey,
} from '../../core/labels';
import { LanguageService } from '../../core/language.service';
import { pageSeo } from '../../core/seo.service';
import { Badge } from '../../shared/badge';
import { LkDatePipe, MoneyPipe } from '../../shared/format.pipes';
import { StateMessage } from '../../shared/state-message';
import { ok } from '../../core/resource';

const pageSize = 20;

/** The customer's bookings (upcoming and past) and hire requests still waiting for a choice. */
@Component({
  selector: 'pw-bookings-page',
  imports: [TranslatePipe, RouterLink, LkDatePipe, MoneyPipe, StateMessage, Badge],
  templateUrl: './bookings.page.html',
  styleUrl: './bookings.page.scss',
})
export class BookingsPage {
  protected readonly ok = ok;
  private readonly api = inject(BookingApi);
  private readonly translate = inject(TranslateService);
  protected readonly language = inject(LanguageService);

  protected readonly scope = signal<MyBookingsScope>(MyBookingsScope.Upcoming);
  protected readonly Upcoming = MyBookingsScope.Upcoming;
  protected readonly Past = MyBookingsScope.Past;
  protected readonly items = signal<BookingListItem[]>([]);
  protected readonly page = signal(1);
  protected readonly hasMore = signal(false);
  protected readonly loadingMore = signal(false);

  protected readonly bookings = rxResource({
    params: () => this.scope(),
    stream: ({ params }) =>
      this.api.getBookings(params, 1, pageSize).pipe(
        map((result) => {
          this.items.set(result.items);
          this.page.set(1);
          this.hasMore.set(result.hasNextPage);
          return result;
        }),
      ),
  });
  protected readonly error = computed(() =>
    this.bookings.error() ? errorText(this.bookings.error(), this.translate) : null,
  );

  protected readonly requests = rxResource({
    stream: () =>
      this.api.getHireRequests(1, 20).pipe(
        map((result) => result.items.filter((request) => isRequestOpen(request.status))),
        catchError(() => of<HireRequestResponse[]>([])),
      ),
  });

  protected readonly bookingStatusKey = bookingStatusKey;
  protected readonly bookingStatusTone = bookingStatusTone;
  protected readonly hireStatusKey = hireStatusKey;
  protected readonly hireStatusTone = hireStatusTone;
  protected readonly tripTypeKey = tripTypeKey;
  protected readonly openQuotes = openQuotes;

  constructor() {
    pageSeo((translate) => ({
      title: translate.instant('nav.bookings'),
      description: '',
      path: '/bookings',
      noIndex: true,
    }));
  }

  protected loadMore(): void {
    if (this.loadingMore()) {
      return;
    }
    this.loadingMore.set(true);
    const next = this.page() + 1;
    this.api.getBookings(this.scope(), next, pageSize).subscribe({
      next: (result) => {
        this.items.update((items) => [...items, ...result.items]);
        this.page.set(next);
        this.hasMore.set(result.hasNextPage);
        this.loadingMore.set(false);
      },
      error: () => this.loadingMore.set(false),
    });
  }
}
