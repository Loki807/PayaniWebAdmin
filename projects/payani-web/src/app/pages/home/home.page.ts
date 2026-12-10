import { Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { TripApi } from '@payani/shared/api/trip-api';
import { catchError, of } from 'rxjs';
import { LanguageService } from '../../core/language.service';
import { environment } from '../../../environments/environment';
import { pageSeo } from '../../core/seo.service';
import { routeLink } from '../routes/route-links';
import { SearchForm } from './search-form';
import { ok } from '../../core/resource';

@Component({
  selector: 'pw-home-page',
  imports: [TranslatePipe, RouterLink, SearchForm],
  templateUrl: './home.page.html',
  styleUrl: './home.page.scss',
})
export class HomePage {
  private readonly api = inject(TripApi);
  private readonly language = inject(LanguageService);

  protected readonly routes = rxResource({
    params: () => this.language.current(),
    stream: ({ params }) => this.api.getRoutes(undefined, params).pipe(catchError(() => of([]))),
  });
  protected readonly popular = computed(() => (ok(this.routes) ?? []).slice(0, 8));
  protected readonly routeLink = routeLink;

  constructor() {
    pageSeo((translate) => ({
      title: translate.instant('home.seoTitle'),
      description: translate.instant('home.seoDescription'),
      path: '/',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'Payani',
        url: environment.siteUrl,
      },
    }));
  }
}
