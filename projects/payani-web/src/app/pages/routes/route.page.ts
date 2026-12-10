import { Component, RESPONSE_INIT, computed, effect, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { TripApi } from '@payani/shared/api/trip-api';
import { describeProblem } from '@payani/shared/core/problem';
import { environment } from '../../../environments/environment';
import { errorText } from '../../core/errors';
import { addDays, colomboToday, splitDuration } from '../../core/format';
import { LanguageService } from '../../core/language.service';
import { pageSeo } from '../../core/seo.service';
import { LkDatePipe } from '../../shared/format.pipes';
import { StateMessage } from '../../shared/state-message';
import { SearchForm } from '../home/search-form';
import { ok } from '../../core/resource';

/**
 * A route's landing page (/bus/jaffna-to-colombo, /van/...): stops on the way, distance and time, and links to the
 * next week's trips. Server rendered for search engines; the slug comes from the route catalogue.
 */
@Component({
  selector: 'pw-route-page',
  imports: [TranslatePipe, RouterLink, LkDatePipe, StateMessage, SearchForm],
  templateUrl: './route.page.html',
  styleUrl: './route.page.scss',
})
export class RoutePage {
  protected readonly ok = ok;
  private readonly api = inject(TripApi);
  private readonly translate = inject(TranslateService);
  private readonly response = inject(RESPONSE_INIT, { optional: true });
  protected readonly language = inject(LanguageService);

  readonly slug = input.required<string>();
  /** Route data: 'bus' or 'van', the word in the address. */
  readonly kind = input<'bus' | 'van'>('bus');

  protected readonly detail = rxResource({
    params: () => ({ slug: this.slug(), lang: this.language.current() }),
    stream: ({ params }) => this.api.getRoutesBySlugOrId(params.slug, params.lang),
  });
  protected readonly notFound = computed(() => describeProblem(this.detail.error()).status === 404);
  protected readonly error = computed(() =>
    this.detail.error() && !this.notFound() ? errorText(this.detail.error(), this.translate) : null,
  );
  protected readonly days = computed(() => {
    const today = colomboToday();
    return Array.from({ length: 7 }, (_, index) => addDays(today, index));
  });
  protected readonly splitDuration = splitDuration;

  constructor() {
    effect(() => {
      if (this.notFound() && this.response) {
        this.response.status = 404;
      }
    });

    pageSeo((translate) => {
      const detail = ok(this.detail);
      if (!detail) {
        return null;
      }
      const { route } = detail;
      const words = { from: route.from.name, to: route.to.name };
      const kindKey = this.kind() === 'van' ? 'routes.vanTitle' : 'routes.busTitle';
      return {
        title: translate.instant(kindKey, words),
        description: translate.instant('routes.description', {
          ...words,
          km: route.distanceKm,
          stops: detail.stops.length,
        }),
        path: `/${this.kind()}/${route.slug}`,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': this.kind() === 'van' ? 'Trip' : 'BusTrip',
          name: `${route.from.name} → ${route.to.name}`,
          url: `${environment.siteUrl}/${this.kind()}/${route.slug}`,
          ...(this.kind() === 'van'
            ? {}
            : {
                departureBusStop: { '@type': 'BusStop', name: route.from.name },
                arrivalBusStop: { '@type': 'BusStop', name: route.to.name },
              }),
          provider: { '@type': 'Organization', name: 'Payani', url: environment.siteUrl },
        },
      };
    });
  }
}
