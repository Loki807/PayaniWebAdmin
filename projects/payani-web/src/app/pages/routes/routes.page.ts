import { Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { RouteSummary, TripApi } from '@payani/shared/api/trip-api';
import { errorText } from '../../core/errors';
import { splitDuration } from '../../core/format';
import { LanguageService } from '../../core/language.service';
import { pageSeo } from '../../core/seo.service';
import { StateMessage } from '../../shared/state-message';
import { routeLink } from './route-links';
import { ok } from '../../core/resource';

/** Every route Payani sells, grouped by the town it starts from. Server rendered for search engines. */
@Component({
  selector: 'pw-routes-page',
  imports: [TranslatePipe, RouterLink, StateMessage],
  template: `
    <div class="container page">
      <h1>{{ 'routes.title' | translate }}</h1>
      <p class="muted">{{ 'routes.intro' | translate }}</p>
      <pw-state [loading]="routes.isLoading()" [error]="error()" (retry)="routes.reload()" />
      @for (group of groups(); track group.from) {
        <section class="group">
          <h2>{{ 'routes.from' | translate: { town: group.from } }}</h2>
          <ul>
            @for (route of group.routes; track route.id) {
              @let d = splitDuration(route.estimatedDurationMinutes);
              <li>
                <a [routerLink]="routeLink(route)">{{ route.from.name }} → {{ route.to.name }}</a>
                <span class="muted small">
                  {{ route.distanceKm }} km ·
                  {{ 'results.duration' | translate: { hours: d.hours, minutes: d.minutes } }}
                </span>
              </li>
            }
          </ul>
        </section>
      }
    </div>
  `,
  styles: `
    .group ul {
      list-style: none;
      padding: 0;
      margin: 0 0 1.5rem;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 0.5rem;
    }
    li {
      display: flex;
      flex-direction: column;
      padding: 0.75rem 1rem;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
    }
  `,
})
export class RoutesPage {
  protected readonly ok = ok;
  private readonly api = inject(TripApi);
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);

  protected readonly routes = rxResource({
    params: () => this.language.current(),
    stream: ({ params }) => this.api.getRoutes(undefined, params),
  });
  protected readonly error = computed(() =>
    this.routes.error() ? errorText(this.routes.error(), this.translate) : null,
  );
  protected readonly groups = computed(() => {
    const byTown = new Map<string, RouteSummary[]>();
    for (const route of ok(this.routes) ?? []) {
      byTown.set(route.from.name, [...(byTown.get(route.from.name) ?? []), route]);
    }
    return [...byTown.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([from, routes]) => ({
        from,
        routes: routes.sort((a, b) => a.to.name.localeCompare(b.to.name)),
      }));
  });
  protected readonly routeLink = routeLink;
  protected readonly splitDuration = splitDuration;

  constructor() {
    pageSeo((translate) => ({
      title: translate.instant('routes.title'),
      description: translate.instant('routes.intro'),
      path: '/routes',
    }));
  }
}
