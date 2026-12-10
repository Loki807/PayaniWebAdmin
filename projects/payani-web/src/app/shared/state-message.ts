import { Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

/** A loading line, or an error with an optional retry button. */
@Component({
  selector: 'pw-state',
  imports: [TranslatePipe],
  template: `
    @if (error()) {
      <div class="state state--error" role="alert">
        <p>{{ error() }}</p>
        @if (retryable()) {
          <button type="button" class="button button--ghost" (click)="retry.emit()">
            {{ 'common.retry' | translate }}
          </button>
        }
      </div>
    } @else if (loading()) {
      <div class="state" aria-live="polite">
        <span class="spinner" aria-hidden="true"></span>
        <p>{{ loadingText() || ('common.loading' | translate) }}</p>
      </div>
    }
  `,
  styles: `
    .state {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.75rem;
      padding: 2.5rem 1rem;
      text-align: center;
      color: var(--text-muted);
    }
    .state--error {
      color: var(--danger);
    }
  `,
})
export class StateMessage {
  readonly loading = input(false);
  readonly loadingText = input('');
  readonly error = input<string | null>(null);
  readonly retryable = input(true);
  readonly retry = output();
}
