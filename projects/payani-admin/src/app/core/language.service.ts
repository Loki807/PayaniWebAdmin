import { Injectable, inject, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';

export type LanguageCode = 'en' | 'ta' | 'si';

export const Languages: { code: LanguageCode; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'ta', label: 'தமிழ்' },
  { code: 'si', label: 'සිංහල' },
];

const storageKey = 'payani.admin.lang';

/** Panel language (English, Tamil or Sinhala), remembered in the browser. */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly translate = inject(TranslateService);
  readonly current = signal<LanguageCode>(this.initial());

  init(): void {
    this.use(this.current());
  }

  use(code: LanguageCode): void {
    this.current.set(code);
    localStorage.setItem(storageKey, code);
    document.documentElement.lang = code;
    this.translate.use(code);
  }

  private initial(): LanguageCode {
    const saved = localStorage.getItem(storageKey);
    return saved === 'ta' || saved === 'si' ? saved : 'en';
  }
}
