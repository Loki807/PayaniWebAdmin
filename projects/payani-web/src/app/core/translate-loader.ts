import { TranslateLoader, TranslationObject } from '@ngx-translate/core';
import { Observable, from, map } from 'rxjs';

const loaders: Record<string, () => Promise<{ default: TranslationObject }>> = {
  en: () => import('../../i18n/en.json'),
  ta: () => import('../../i18n/ta.json'),
  si: () => import('../../i18n/si.json'),
};

/**
 * The texts ship with the app as one chunk per language instead of being fetched over HTTP: the SSR server renders
 * in the visitor's language with no extra request, and the browser loads only that language's chunk before it
 * starts, so hydration sees the same strings the server used.
 */
export class BundledTranslateLoader extends TranslateLoader {
  getTranslation(lang: string): Observable<TranslationObject> {
    const load = loaders[lang] ?? loaders['en']!;
    return from(load()).pipe(map((module) => module.default));
  }
}
