import { Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { TripApi, TripSearchResult } from '@payani/shared/api/trip-api';
import { of } from 'rxjs';
import { errorText } from '../../core/errors';
import { addDays, colomboToday, isIsoDate, splitDuration } from '../../core/format';
import { tripTypeKey, vehicleTypeKey } from '../../core/labels';
import { LanguageService } from '../../core/language.service';
import { ResultFilters, SortOrder, TimeOfDay, applyFilters, emptyFilters } from '../../core/search';
import { pageSeo } from '../../core/seo.service';
import { StopsService } from '../../core/stops.service';
import { LkDatePipe, MoneyPipe } from '../../shared/format.pipes';
import { StateMessage } from '../../shared/state-message';
import { SearchForm } from '../home/search-form';
import { ok } from '../../core/resource';

/** Trips between two towns on one day, with day navigation, filters and sorting. Rendered on the server. */
@Component({
  selector: 'pw-results-page',
  imports: [TranslatePipe, RouterLink, LkDatePipe, MoneyPipe, StateMessage, SearchForm],
  templateUrl: './results.page.html',
  styleUrl: './results.page.scss',
})
export class ResultsPage {
  protected readonly ok = ok;
  private readonly api = inject(TripApi);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);
  private readonly stopsService = inject(StopsService);
  protected readonly language = inject(LanguageService);

  /** Query parameters ?from=&to=&date= */
  readonly from = input<string>();
  readonly to = input<string>();
  readonly date = input<string>();

  protected readonly today = colomboToday();
  protected readonly day = computed(() => {
    const date = this.date();
    return isIsoDate(date) && date >= this.today ? date : this.today;
  });
  protected readonly valid = computed(
    () => !!this.from() && !!this.to() && this.from() !== this.to(),
  );
  protected readonly filters = signal<ResultFilters>(emptyFilters);
  protected readonly editing = signal(false);
  protected readonly times: TimeOfDay[] = ['morning', 'afternoon', 'evening', 'night'];
  protected readonly sorts: SortOrder[] = ['departure', 'price', 'duration'];

  private readonly stops = rxResource({
    params: () => this.language.current(),
    stream: ({ params }) => this.stopsService.all(params),
  });
  protected readonly fromName = computed(() => this.stopName(this.from()));
  protected readonly toName = computed(() => this.stopName(this.to()));

  protected readonly results = rxResource({
    params: () => ({
      from: this.from(),
      to: this.to(),
      date: this.day(),
      lang: this.language.current(),
    }),
    stream: ({ params }) =>
      params.from && params.to && params.from !== params.to
        ? this.api.getSearch(params.from, params.to, params.date, undefined, undefined, params.lang)
        : of<TripSearchResult[]>([]),
  });
  protected readonly shown = computed(() => applyFilters(ok(this.results) ?? [], this.filters()));
  protected readonly error = computed(() =>
    this.results.error() ? errorText(this.results.error(), this.translate) : null,
  );

  protected readonly tripTypeKey = tripTypeKey;
  protected readonly vehicleTypeKey = vehicleTypeKey;
  protected readonly splitDuration = splitDuration;

  constructor() {
    pageSeo((translate) => {
      const from = this.fromName();
      const to = this.toName();
      if (!from || !to) {
        return {
          title: translate.instant('results.title'),
          description: '',
          path: '/search',
          noIndex: true,
        };
      }
      return {
        title: translate.instant('results.seoTitle', { from, to }),
        description: translate.instant('results.seoDescription', { from, to }),
        path: `/search?from=${this.from()}&to=${this.to()}`,
        noIndex: true,
      };
    });
  }

  protected moveDay(days: number): void {
    const next = addDays(this.day(), days);
    if (next < this.today) {
      return;
    }
    void this.router.navigate([], { queryParams: { date: next }, queryParamsHandling: 'merge' });
  }

  protected toggleTime(time: TimeOfDay): void {
    this.filters.update((filters) => ({
      ...filters,
      times: filters.times.includes(time)
        ? filters.times.filter((item) => item !== time)
        : [...filters.times, time],
    }));
  }

  protected setSort(sort: string): void {
    if (this.sorts.includes(sort as SortOrder)) {
      this.filters.update((filters) => ({ ...filters, sort: sort as SortOrder }));
    }
  }

  protected toggleAc(): void {
    this.filters.update((filters) => ({ ...filters, acOnly: !filters.acOnly }));
  }

  protected clearFilters(): void {
    this.filters.set({ ...emptyFilters, sort: this.filters().sort });
  }

  private stopName(id: string | undefined): string {
    return (ok(this.stops) ?? []).find((stop) => stop.id === id)?.name ?? '';
  }
}
