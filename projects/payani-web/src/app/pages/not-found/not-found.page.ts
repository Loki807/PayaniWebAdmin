import { Component, RESPONSE_INIT, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { pageSeo } from '../../core/seo.service';

@Component({
  selector: 'pw-not-found-page',
  imports: [TranslatePipe, RouterLink],
  template: `
    <div class="container page narrow">
      <div class="card empty">
        <h1>{{ 'notFound.title' | translate }}</h1>
        <p class="muted">{{ 'notFound.text' | translate }}</p>
        <a routerLink="/" class="button">{{ 'notFound.home' | translate }}</a>
      </div>
    </div>
  `,
  styles: `
    .empty {
      text-align: center;
      padding: 2.5rem 1rem;
    }
  `,
})
export class NotFoundPage {
  constructor() {
    const response = inject(RESPONSE_INIT, { optional: true });
    if (response) {
      response.status = 404;
    }
    pageSeo((translate) => ({
      title: translate.instant('notFound.title'),
      description: '',
      path: '/404',
      noIndex: true,
    }));
  }
}
