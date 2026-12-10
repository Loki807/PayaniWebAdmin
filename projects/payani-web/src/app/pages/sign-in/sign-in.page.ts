import { Component, DestroyRef, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { RequestOtpResponse } from '@payani/shared/api/identity-api';
import { AuthService } from '../../core/auth.service';
import { clock } from '../../core/checkout-store';
import { errorText } from '../../core/errors';
import { safeNext } from '../../core/guards';
import { LanguageService } from '../../core/language.service';
import { displayPhone, normalizePhone } from '../../core/phone';
import { pageSeo } from '../../core/seo.service';

/** Sign in with a one-time SMS code; there are no passwords. */
@Component({
  selector: 'pw-sign-in-page',
  imports: [TranslatePipe, FormsModule, RouterLink],
  templateUrl: './sign-in.page.html',
  styles: `
    .card {
      margin-top: 1rem;
    }
    form {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    .code {
      font-size: 1.5rem;
      letter-spacing: 0.4em;
      text-align: center;
    }
  `,
})
export class SignInPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);

  /** ?next= the page to return to. */
  readonly next = input<string>();

  protected phone = '';
  protected code = '';
  protected readonly challenge = signal<RequestOtpResponse | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly resendIn = signal(0);
  protected readonly clock = clock;
  protected readonly displayPhone = displayPhone;

  constructor() {
    if (this.auth.isSignedIn()) {
      void this.router.navigateByUrl(safeNext(this.next()));
    }
    const timer = setInterval(
      () => this.resendIn.update((seconds) => Math.max(0, seconds - 1)),
      1000,
    );
    inject(DestroyRef).onDestroy(() => clearInterval(timer));

    pageSeo((translate) => ({
      title: translate.instant('auth.title'),
      description: translate.instant('auth.phoneIntro'),
      path: '/sign-in',
      noIndex: true,
    }));
  }

  protected sendCode(): void {
    const phone = normalizePhone(this.phone);
    if (!phone) {
      this.error.set(this.translate.instant('validation.phone'));
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.auth.requestCode(phone, this.language.current()).subscribe({
      next: (challenge) => {
        this.busy.set(false);
        this.code = '';
        this.challenge.set(challenge);
        this.resendIn.set(challenge.resendAfterSeconds);
      },
      error: (failure: unknown) => {
        this.busy.set(false);
        this.error.set(errorText(failure, this.translate));
      },
    });
  }

  protected verify(): void {
    const challenge = this.challenge();
    const code = this.code.replace(/\D/g, '');
    if (!challenge || code.length !== challenge.codeLength) {
      this.error.set(
        this.translate.instant('auth.codeLength', { length: challenge?.codeLength ?? 6 }),
      );
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.auth.verifyCode(challenge.challengeId, code).subscribe({
      next: () => void this.router.navigateByUrl(safeNext(this.next())),
      error: (failure: unknown) => {
        this.busy.set(false);
        this.error.set(errorText(failure, this.translate));
      },
    });
  }

  protected changeNumber(): void {
    this.challenge.set(null);
    this.error.set(null);
  }
}
