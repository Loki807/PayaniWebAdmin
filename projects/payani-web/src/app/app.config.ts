import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import {
  provideClientHydration,
  withEventReplay,
  withNoHttpTransferCache,
} from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { provideTranslateLoader, provideTranslateService } from '@ngx-translate/core';
import { BOOKING_API_BASE_URL } from '@payani/shared/api/booking-api';
import { IDENTITY_API_BASE_URL } from '@payani/shared/api/identity-api';
import { PAYMENT_API_BASE_URL } from '@payani/shared/api/payment-api';
import { TRIP_API_BASE_URL } from '@payani/shared/api/trip-api';
import { firstValueFrom } from 'rxjs';
import { environment } from '../environments/environment';
import { routes } from './app.routes';
import { authInterceptor, languageInterceptor } from './core/http.interceptors';
import { LanguageService } from './core/language.service';
import { blobTransferCacheInterceptor } from './core/transfer-cache';
import { BundledTranslateLoader } from './core/translate-loader';

/** Where the API clients send requests. The SSR server may override it (see app.config.server.ts). */
export const apiBaseUrlProviders = (baseUrl: string) => [
  { provide: IDENTITY_API_BASE_URL, useValue: baseUrl },
  { provide: TRIP_API_BASE_URL, useValue: baseUrl },
  { provide: BOOKING_API_BASE_URL, useValue: baseUrl },
  { provide: PAYMENT_API_BASE_URL, useValue: baseUrl },
];

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
    ),
    provideHttpClient(
      withFetch(),
      withInterceptors([languageInterceptor, authInterceptor, blobTransferCacheInterceptor]),
    ),
    // Angular's HTTP transfer cache drops Blob bodies; blobTransferCacheInterceptor does that job instead.
    provideClientHydration(withEventReplay(), withNoHttpTransferCache()),
    provideTranslateService({
      loader: provideTranslateLoader(BundledTranslateLoader),
      fallbackLang: 'en',
      lang: 'en',
    }),
    ...apiBaseUrlProviders(environment.apiBaseUrl),
    provideAppInitializer(() => firstValueFrom(inject(LanguageService).init())),
  ],
};
