import { Component, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { filter } from 'rxjs';
import { AuthService } from './core/auth.service';
import { LanguageCode, LanguageService, Languages, isLanguage } from './core/language.service';
import { site } from './core/site';

/** The page frame: header with navigation and language switch, the page, and the footer. */
@Component({
  selector: 'pw-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TranslatePipe],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly auth = inject(AuthService);
  protected readonly language = inject(LanguageService);
  protected readonly languages = Languages;
  protected readonly menuOpen = signal(false);
  protected readonly year = new Date().getFullYear();
  protected readonly site = site;

  constructor() {
    inject(Router)
      .events.pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe(() => this.menuOpen.set(false));
  }

  protected changeLanguage(code: string): void {
    if (isLanguage(code)) {
      this.language.use(code as LanguageCode);
    }
  }
}
