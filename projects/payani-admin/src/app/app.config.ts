import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import Aura from '@primeuix/themes/aura';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTranslateHttpLoader } from '@ngx-translate/http-loader';
import { ConfirmationService, MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { environment } from '../environments/environment';
import { primeUiLicenseKey } from '../environments/primeui-license';
import { BOOKING_API_BASE_URL } from './api/booking-api';
import { FLEET_API_BASE_URL } from './api/fleet-api';
import { IDENTITY_API_BASE_URL } from './api/identity-api';
import { PAYMENT_API_BASE_URL } from './api/payment-api';
import { TRIP_API_BASE_URL } from './api/trip-api';
import { routes } from './app.routes';
import { authInterceptor } from './core/auth.interceptor';
import { LanguageService } from './core/language.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([authInterceptor])),
    providePrimeNG({
      theme: { preset: Aura, options: { darkModeSelector: '.payani-dark' } },
      ...(primeUiLicenseKey ? { license: primeUiLicenseKey } : {}),
    }),
    provideTranslateService({
      loader: provideTranslateHttpLoader({ prefix: './i18n/', suffix: '.json' }),
      fallbackLang: 'en',
      lang: 'en',
    }),
    { provide: IDENTITY_API_BASE_URL, useValue: environment.apiBaseUrl },
    { provide: FLEET_API_BASE_URL, useValue: environment.apiBaseUrl },
    { provide: TRIP_API_BASE_URL, useValue: environment.apiBaseUrl },
    { provide: BOOKING_API_BASE_URL, useValue: environment.apiBaseUrl },
    { provide: PAYMENT_API_BASE_URL, useValue: environment.apiBaseUrl },
    MessageService,
    ConfirmationService,
    provideAppInitializer(() => inject(LanguageService).init()),
  ],
};
