import { Component, computed, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { addDays, colomboToday, isIsoDate } from '../../core/format';
import { LanguageService } from '../../core/language.service';
import { StopsService } from '../../core/stops.service';
import { StopPicker } from '../../shared/stop-picker';
import { ok } from '../../core/resource';

/** From, to and date; sends the visitor to the results page. Used on the home and route pages. */
@Component({
  selector: 'pw-search-form',
  imports: [TranslatePipe, StopPicker],
  template: `
    <form class="search" (submit)="$event.preventDefault(); find()" novalidate>
      <div class="search__places">
        <pw-stop-picker
          [stops]="ok(stops) ?? []"
          [label]="'search.from' | translate"
          [placeholder]="'search.choose' | translate"
          [invalid]="problem() !== null && !from()"
          [(value)]="from"
        />
        <button type="button" class="swap" [title]="'search.swap' | translate" (click)="swap()">
          <span aria-hidden="true">⇄</span>
          <span class="sr-only">{{ 'search.swap' | translate }}</span>
        </button>
        <pw-stop-picker
          [stops]="ok(stops) ?? []"
          [label]="'search.to' | translate"
          [placeholder]="'search.choose' | translate"
          [invalid]="problem() !== null && !to()"
          [(value)]="to"
        />
      </div>
      <div class="search__date">
        <label class="field">
          <span class="field__label">{{ 'search.date' | translate }}</span>
          <input
            type="date"
            [min]="today"
            [max]="lastDay"
            [value]="date()"
            (change)="pickDate($any($event.target).value)"
          />
        </label>
        <div class="row">
          <button
            type="button"
            class="chip"
            [attr.aria-pressed]="date() === today"
            (click)="date.set(today)"
          >
            {{ 'search.today' | translate }}
          </button>
          <button
            type="button"
            class="chip"
            [attr.aria-pressed]="date() === tomorrow"
            (click)="date.set(tomorrow)"
          >
            {{ 'search.tomorrow' | translate }}
          </button>
        </div>
      </div>
      @if (problem(); as key) {
        <p class="field__error" role="alert">{{ key | translate }}</p>
      }
      @if (stops.error()) {
        <p class="field__error" role="alert">{{ 'errors.network' | translate }}</p>
      }
      <button type="submit" class="button button--block">{{ 'search.find' | translate }}</button>
    </form>
  `,
  styles: `
    .search {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    .search__places {
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      gap: 0.5rem;
      align-items: end;
    }
    .swap {
      border: 1px solid var(--border-strong);
      background: var(--surface);
      border-radius: 50%;
      width: 2.6rem;
      height: 2.6rem;
      font-size: 1.1rem;
      cursor: pointer;
    }
    .search__date {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      align-items: end;
      .field {
        flex: 1;
        min-width: 180px;
      }
    }
    @media (max-width: 560px) {
      .search__places {
        grid-template-columns: 1fr;
      }
      .swap {
        justify-self: center;
        transform: rotate(90deg);
      }
    }
  `,
})
export class SearchForm {
  protected readonly ok = ok;
  private readonly router = inject(Router);
  private readonly language = inject(LanguageService);
  private readonly stopsService = inject(StopsService);

  readonly initialFrom = input<string | undefined>(undefined);
  readonly initialTo = input<string | undefined>(undefined);
  readonly initialDate = input<string | undefined>(undefined);

  protected readonly today = colomboToday();
  protected readonly tomorrow = addDays(this.today, 1);
  /** Trips are generated about 60 days ahead. */
  protected readonly lastDay = addDays(this.today, 90);

  protected readonly from = signal<string | undefined>(undefined);
  protected readonly to = signal<string | undefined>(undefined);
  protected readonly date = signal(this.today);
  protected readonly submitted = signal(false);

  protected readonly stops = rxResource({
    params: () => this.language.current(),
    stream: ({ params }) => this.stopsService.all(params),
  });

  protected readonly problem = computed(() => {
    if (!this.submitted()) return null;
    if (!this.from() || !this.to()) return 'search.pickBoth';
    if (this.from() === this.to()) return 'search.sameStop';
    return null;
  });

  ngOnInit(): void {
    this.from.set(this.initialFrom());
    this.to.set(this.initialTo());
    const date = this.initialDate();
    if (isIsoDate(date) && date >= this.today) {
      this.date.set(date);
    }
  }

  protected swap(): void {
    const from = this.from();
    this.from.set(this.to());
    this.to.set(from);
  }

  protected pickDate(value: string): void {
    if (isIsoDate(value)) {
      this.date.set(value < this.today ? this.today : value);
    }
  }

  protected find(): void {
    this.submitted.set(true);
    if (this.problem() !== null) {
      return;
    }
    void this.router.navigate(['/search'], {
      queryParams: { from: this.from(), to: this.to(), date: this.date() },
    });
  }
}
