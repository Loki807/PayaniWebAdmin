import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { site } from '../../core/site';
import { pageSeo } from '../../core/seo.service';

export type InfoPageName = 'about' | 'faq' | 'contact' | 'terms' | 'privacy' | 'refunds';

/** The sections of each page; texts are info.<page>.<section>.title and .text in the translations. */
export const infoSections: Record<InfoPageName, string[]> = {
  about: ['what', 'operators', 'languages'],
  faq: ['book', 'pay', 'ticket', 'cancel', 'someoneElse', 'ladies', 'hire', 'change'],
  contact: ['email', 'booking', 'operators'],
  terms: ['service', 'booking', 'payment', 'cancel', 'travel', 'liability', 'law'],
  privacy: ['collect', 'use', 'share', 'keep', 'rights'],
  refunds: ['rules', 'fee', 'tripCancelled', 'how', 'cash'],
};

/** About, FAQ, contact, terms, privacy and refund pages, in the visitor's language. Server rendered. */
@Component({
  selector: 'pw-info-page',
  imports: [TranslatePipe, RouterLink],
  template: `
    <article class="container page narrow prose">
      <h1>{{ 'info.' + page() + '.title' | translate }}</h1>
      <p class="lead">{{ 'info.' + page() + '.intro' | translate }}</p>
      @if (page() === 'contact') {
        <p class="card email">
          <a [href]="'mailto:' + site.supportEmail">{{ site.supportEmail }}</a>
        </p>
      }
      @for (section of sections(); track section) {
        <section>
          <h2>{{ 'info.' + page() + '.' + section + '.title' | translate }}</h2>
          <p>
            {{
              'info.' + page() + '.' + section + '.text' | translate: { email: site.supportEmail }
            }}
          </p>
        </section>
      }
      @if (page() === 'faq') {
        <p class="muted">
          {{ 'info.faq.more' | translate }}
          <a routerLink="/contact">{{ 'info.contact.title' | translate }}</a>
        </p>
      }
      @if (legal()) {
        <p class="muted small">{{ 'info.updated' | translate }}</p>
      }
    </article>
  `,
  styles: `
    .lead {
      font-size: 1.1rem;
      color: var(--text-muted);
    }
    .email {
      font-size: 1.2rem;
      font-weight: 600;
    }
  `,
})
export class InfoPage {
  /** Route data. */
  readonly page = input.required<InfoPageName>();
  protected readonly sections = computed(() => infoSections[this.page()]);
  protected readonly legal = computed(() => ['terms', 'privacy', 'refunds'].includes(this.page()));
  protected readonly site = site;

  constructor() {
    pageSeo((translate) => {
      const page = this.page();
      const faq = page === 'faq';
      return {
        title: translate.instant(`info.${page}.title`),
        description: translate.instant(`info.${page}.intro`),
        path: `/${page}`,
        jsonLd: faq
          ? {
              '@context': 'https://schema.org',
              '@type': 'FAQPage',
              mainEntity: infoSections.faq.map((section) => ({
                '@type': 'Question',
                name: translate.instant(`info.faq.${section}.title`),
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: translate.instant(`info.faq.${section}.text`),
                },
              })),
            }
          : undefined,
      };
    });
  }
}
