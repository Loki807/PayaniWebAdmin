import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, REQUEST, inject, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';

export type LanguageCode = 'en' | 'ta' | 'si';

export const Languages: { code: LanguageCode; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'ta', label: 'தமிழ்' },
  { code: 'si', label: 'සිංහල' },
];

/** The cookie that keeps the chosen language, so the server renders pages in it too. */
export const languageCookie = 'payani_lang';

export function isLanguage(value: unknown): value is LanguageCode {
  return value === 'en' || value === 'ta' || value === 'si';
}

function cookieValue(cookies: string | null | undefined, name: string): string | null {
  for (const part of (cookies ?? '').split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) {
      return decodeURIComponent(rest.join('='));
    }
  }
  return null;
}

/**
 * The site language. A `?lang=` link wins, then the cookie; otherwise English. The server and the browser decide
 * the same way, so a page never switches language while it hydrates.
 */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly translate = inject(TranslateService);
  private readonly document = inject(DOCUMENT);
  private readonly request = inject(REQUEST, { optional: true });
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly current = signal<LanguageCode>('en');

  /** Picks the language and loads its texts; the app waits for this before it renders. */
  init(): Observable<unknown> {
    return this.apply(this.initial());
  }

  use(code: LanguageCode): void {
    this.apply(code).subscribe();
    if (this.browser) {
      this.document.cookie = `${languageCookie}=${code}; path=/; max-age=31536000; samesite=lax`;
    }
  }

  private apply(code: LanguageCode): Observable<unknown> {
    this.current.set(code);
    this.document.documentElement.lang = code;
    return this.translate.use(code);
  }

  private initial(): LanguageCode {
    const url = this.browser ? this.document.location.href : (this.request?.url ?? '');
    const fromQuery = url ? new URL(url, 'http://localhost').searchParams.get('lang') : null;
    if (isLanguage(fromQuery)) {
      return fromQuery;
    }

    const cookies = this.browser ? this.document.cookie : this.request?.headers.get('cookie');
    const saved = cookieValue(cookies, languageCookie);
    return isLanguage(saved) ? saved : 'en';
  }
}
