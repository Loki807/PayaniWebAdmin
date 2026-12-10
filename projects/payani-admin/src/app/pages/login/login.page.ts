import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { InputOtpModule } from 'primeng/inputotp';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { RequestOtpResponse } from '@payani/shared/api/identity-api';
import { AuthService } from '../../core/auth.service';
import { LanguageCode, LanguageService, Languages } from '../../core/language.service';
import { describeProblem } from '../../core/problem';

/** Sign-in with a phone number and the 6-digit SMS code. Only admin accounts get in. */
@Component({
  selector: 'pa-login',
  imports: [
    FormsModule,
    TranslatePipe,
    ButtonModule,
    CardModule,
    InputOtpModule,
    InputTextModule,
    SelectModule,
  ],
  templateUrl: './login.page.html',
  styleUrl: './login.page.scss',
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly language = inject(LanguageService);
  protected readonly languages = Languages;

  /** Where to go after signing in (set by the auth guard). */
  readonly returnUrl = input<string>('/');

  protected phoneNumber = '';
  protected code = '';
  protected readonly challenge = signal<RequestOtpResponse | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected setLanguage(code: LanguageCode): void {
    this.language.use(code);
  }

  protected requestCode(): void {
    this.error.set(null);
    this.busy.set(true);
    this.auth.requestCode(this.phoneNumber.trim(), this.language.current()).subscribe({
      next: (challenge) => {
        this.challenge.set(challenge);
        this.code = '';
        this.busy.set(false);
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  protected verify(): void {
    const challenge = this.challenge();
    if (!challenge || this.code.length !== challenge.codeLength) {
      return;
    }

    this.error.set(null);
    this.busy.set(true);
    this.auth.verifyCode(challenge.challengeId, this.code).subscribe({
      next: () => void this.router.navigateByUrl(this.returnUrl() || '/'),
      error: (error: unknown) => this.fail(error),
    });
  }

  protected changeNumber(): void {
    this.challenge.set(null);
    this.code = '';
    this.error.set(null);
  }

  private fail(error: unknown): void {
    this.busy.set(false);
    this.error.set(
      error instanceof Error && error.message === 'not-admin'
        ? 'auth.notAdmin'
        : describeProblem(error).title,
    );
  }
}
