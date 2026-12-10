import { Component, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Gender, IdentityApi, SavedPassengerResponse } from '@payani/shared/api/identity-api';
import { AuthService } from '../../core/auth.service';
import { errorText } from '../../core/errors';
import { genderKey } from '../../core/labels';
import { LanguageCode, LanguageService, Languages, isLanguage } from '../../core/language.service';
import { displayPhone, normalizePhone } from '../../core/phone';
import { pageSeo } from '../../core/seo.service';
import { StateMessage } from '../../shared/state-message';
import { ok } from '../../core/resource';

interface PassengerDraft {
  id: string | null;
  fullName: string;
  phoneNumber: string;
  gender: Gender;
  isDefault: boolean;
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Name, email and language for messages; saved passengers; sign out. */
@Component({
  selector: 'pw-account-page',
  imports: [TranslatePipe, FormsModule, StateMessage],
  templateUrl: './account.page.html',
  styleUrl: './account.page.scss',
})
export class AccountPage {
  protected readonly ok = ok;
  private readonly api = inject(IdentityApi);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);

  protected readonly languages = Languages;
  protected readonly genders = [Gender.Female, Gender.Male, Gender.Unspecified];
  protected readonly genderKey = genderKey;
  protected readonly displayPhone = displayPhone;

  protected readonly profile = rxResource({ stream: () => this.api.getMe() });
  protected readonly passengers = rxResource({ stream: () => this.api.getMePassengers() });

  protected name = '';
  protected email = '';
  protected languageCode: LanguageCode = 'en';
  protected readonly editing = signal(false);
  protected readonly saving = signal(false);
  protected readonly profileError = signal<string | null>(null);
  protected readonly saved = signal(false);

  protected readonly draft = signal<PassengerDraft | null>(null);
  protected readonly passengerError = signal<string | null>(null);

  constructor() {
    pageSeo((translate) => ({
      title: translate.instant('nav.account'),
      description: '',
      path: '/account',
      noIndex: true,
    }));
  }

  protected edit(): void {
    const profile = ok(this.profile);
    this.name = profile?.fullName ?? '';
    this.email = profile?.email ?? '';
    this.languageCode = isLanguage(profile?.languageCode)
      ? profile.languageCode
      : this.language.current();
    this.profileError.set(null);
    this.saved.set(false);
    this.editing.set(true);
  }

  protected saveProfile(): void {
    const name = this.name.trim();
    const email = this.email.trim();
    if (name.length > 100) {
      this.profileError.set(this.translate.instant('validation.name'));
      return;
    }
    if (email !== '' && !emailPattern.test(email)) {
      this.profileError.set(this.translate.instant('validation.email'));
      return;
    }
    this.saving.set(true);
    this.api
      .putMe({
        fullName: name === '' ? undefined : name,
        email: email === '' ? undefined : email,
        languageCode: this.languageCode,
      })
      .subscribe({
        next: (profile) => {
          this.saving.set(false);
          this.editing.set(false);
          this.saved.set(true);
          this.profile.set(profile);
          this.language.use(this.languageCode);
        },
        error: (failure: unknown) => {
          this.saving.set(false);
          this.profileError.set(errorText(failure, this.translate));
        },
      });
  }

  protected addPassenger(): void {
    this.passengerError.set(null);
    this.draft.set({
      id: null,
      fullName: '',
      phoneNumber: '',
      gender: Gender.Unspecified,
      isDefault: (ok(this.passengers) ?? []).length === 0,
    });
  }

  protected editPassenger(passenger: SavedPassengerResponse): void {
    this.passengerError.set(null);
    this.draft.set({
      id: passenger.id,
      fullName: passenger.fullName,
      phoneNumber: displayPhone(passenger.phoneNumber),
      gender: passenger.gender,
      isDefault: passenger.isDefault,
    });
  }

  protected savePassenger(): void {
    const draft = this.draft();
    if (!draft) {
      return;
    }
    const fullName = draft.fullName.trim();
    const phone = normalizePhone(draft.phoneNumber);
    if (fullName.length < 2 || fullName.length > 100) {
      this.passengerError.set(this.translate.instant('validation.name'));
      return;
    }
    if (!phone) {
      this.passengerError.set(this.translate.instant('validation.phone'));
      return;
    }

    const body = { fullName, phoneNumber: phone, gender: draft.gender, isDefault: draft.isDefault };
    const request = draft.id
      ? this.api.putMePassengersByPassengerId(draft.id, body)
      : this.api.postMePassengers(body);
    this.saving.set(true);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.draft.set(null);
        this.passengers.reload();
      },
      error: (failure: unknown) => {
        this.saving.set(false);
        this.passengerError.set(errorText(failure, this.translate));
      },
    });
  }

  protected removePassenger(passenger: SavedPassengerResponse): void {
    if (
      !confirm(this.translate.instant('passengers.removeConfirm', { name: passenger.fullName }))
    ) {
      return;
    }
    this.api.deleteMePassengersByPassengerId(passenger.id).subscribe({
      next: () => this.passengers.reload(),
      error: (failure: unknown) => this.passengerError.set(errorText(failure, this.translate)),
    });
  }

  protected updateDraft(change: Partial<PassengerDraft>): void {
    this.draft.update((draft) => (draft ? { ...draft, ...change } : draft));
  }

  protected signOut(): void {
    this.auth.signOut();
    void this.router.navigate(['/']);
  }
}
