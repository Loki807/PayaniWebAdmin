import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { TranslateService } from '@ngx-translate/core';
import { environment } from '../../environments/environment';
import { LanguageService } from './language.service';

export interface PageSeo {
  title: string;
  description: string;
  /** The path of this page, for the canonical link and share cards, for example /bus/jaffna-to-colombo. */
  path: string;
  /** Structured data (schema.org) for search engines. */
  jsonLd?: object;
  /** Private pages (bookings, tickets) are kept out of search results. */
  noIndex?: boolean;
}

/** Title, description, canonical link, Open Graph tags and JSON-LD for the page being shown. */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);

  set(page: PageSeo): void {
    const url = environment.siteUrl + page.path;
    const title = page.title.includes('Payani') ? page.title : `${page.title} | Payani`;
    this.title.setTitle(title);
    this.meta.updateTag({ name: 'description', content: page.description });
    this.meta.updateTag({
      name: 'robots',
      content: page.noIndex ? 'noindex, nofollow' : 'index, follow',
    });
    this.meta.updateTag({ property: 'og:title', content: title });
    this.meta.updateTag({ property: 'og:description', content: page.description });
    this.meta.updateTag({ property: 'og:url', content: url });
    this.meta.updateTag({ property: 'og:type', content: 'website' });
    this.meta.updateTag({ property: 'og:site_name', content: 'Payani' });
    this.canonical(url);
    this.structuredData(page.jsonLd);
  }

  private canonical(url: string): void {
    let link = this.document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = this.document.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.document.head.appendChild(link);
    }
    link.setAttribute('href', url);
  }

  private structuredData(data: object | undefined): void {
    this.document.head.querySelector('script[data-payani-jsonld]')?.remove();
    if (!data) {
      return;
    }

    const script = this.document.createElement('script');
    script.setAttribute('type', 'application/ld+json');
    script.setAttribute('data-payani-jsonld', '');
    // JSON-LD inside <script>: escape "<" so a value can never close the tag.
    script.textContent = JSON.stringify(data).replace(/</g, '\\u003c');
    this.document.head.appendChild(script);
  }
}

/**
 * Keeps the page's SEO tags up to date: `build` runs now and again whenever the language or a signal it reads
 * changes. Call it from a component's constructor or a field initializer.
 */
export function pageSeo(build: (translate: TranslateService) => PageSeo | null): void {
  const seo = inject(SeoService);
  const language = inject(LanguageService);
  const translate = inject(TranslateService);
  effect(() => {
    language.current();
    const page = build(translate);
    if (page) {
      seo.set(page);
    }
  });
}
