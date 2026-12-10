import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { IdentityApi } from '@payani/shared/api/identity-api';
import { Session, readSession, toSession, writeSession } from '@payani/shared/core/session';
import { Observable, catchError, finalize, map, of, shareReplay, tap, throwError } from 'rxjs';

const storageKey = 'payani.web.session';

/**
 * The signed-in customer: phone OTP sign-in, the token pair (kept in this browser's localStorage), refresh with
 * one request at a time, and sign-out. On the SSR server nobody is signed in; account pages render in the browser.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(IdentityApi);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly session = signal<Session | null>(
    this.browser ? readSession(storageKey, localStorage) : null,
  );
  private refreshing$: Observable<string> | null = null;

  readonly user = computed(() => this.session()?.user ?? null);
  readonly isSignedIn = computed(() => this.session() !== null);

  get currentSession(): Session | null {
    return this.session();
  }

  requestCode(phoneNumber: string, languageCode: string) {
    return this.api.postAuthOtpRequest({ phoneNumber, languageCode });
  }

  verifyCode(challengeId: string, code: string): Observable<Session> {
    return this.api.postAuthOtpVerify({ challengeId, code, deviceName: 'Payani website' }).pipe(
      map(toSession),
      tap((session) => this.store(session)),
    );
  }

  /** Returns a fresh access token. Concurrent callers share one refresh request. */
  refresh(): Observable<string> {
    const current = this.session();
    if (!current) {
      return throwError(() => new Error('signed-out'));
    }

    this.refreshing$ ??= this.api.postAuthRefresh({ refreshToken: current.refreshToken }).pipe(
      map(toSession),
      tap((session) => this.store(session)),
      map((session) => session.accessToken),
      catchError((error: unknown) => {
        this.store(null);
        return throwError(() => error);
      }),
      finalize(() => (this.refreshing$ = null)),
      shareReplay(1),
    );
    return this.refreshing$;
  }

  /** Signs out on the server (best effort) and in this browser. */
  signOut(): void {
    const current = this.session();
    this.store(null);
    if (current) {
      this.api
        .postAuthLogout({ refreshToken: current.refreshToken, allDevices: false })
        .pipe(catchError(() => of(undefined)))
        .subscribe();
    }
  }

  private store(session: Session | null): void {
    if (this.browser) {
      writeSession(storageKey, session, localStorage);
    }
    this.session.set(session);
  }
}
