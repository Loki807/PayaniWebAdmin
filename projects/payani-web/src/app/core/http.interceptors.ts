import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { accessTokenExpiring } from '@payani/shared/core/session';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { LanguageService } from './language.service';

const authPaths = '/api/identity/auth/';

/** Every API call says which language to answer in (stop names, error messages). */
export const languageInterceptor: HttpInterceptorFn = (request, next) =>
  next(request.clone({ setHeaders: { 'Accept-Language': inject(LanguageService).current() } }));

function withToken(request: HttpRequest<unknown>, token: string) {
  return request.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
}

/**
 * Adds the access token when signed in. Refreshes it first when it is about to expire, and once more when the API
 * answers 401; when the refresh fails the visitor is signed out and the error goes to the page.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const session = auth.currentSession;
  if (request.url.includes(authPaths) || !session) {
    return next(request);
  }

  const send = (token: string) =>
    next(withToken(request, token)).pipe(
      catchError((error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 401) {
          return auth.refresh().pipe(switchMap((fresh) => next(withToken(request, fresh))));
        }

        return throwError(() => error);
      }),
    );

  return accessTokenExpiring(session)
    ? auth.refresh().pipe(switchMap(send))
    : send(session.accessToken);
};
