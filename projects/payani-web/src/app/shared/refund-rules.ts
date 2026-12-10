import { Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

export interface RefundRule {
  minHoursBeforeDeparture: number;
  refundPercent: number;
}

/** The trip's cancellation policy in plain words, from the earliest cancellation to the latest. */
@Component({
  selector: 'pw-refund-rules',
  imports: [TranslatePipe],
  template: `
    @if (sorted().length === 0) {
      <p class="muted">{{ 'refund.none' | translate }}</p>
    } @else {
      <ul class="rules">
        @for (rule of sorted(); track rule.minHoursBeforeDeparture) {
          @if (rule.minHoursBeforeDeparture > 0) {
            <li>
              {{
                'refund.rule'
                  | translate: { hours: rule.minHoursBeforeDeparture, percent: rule.refundPercent }
              }}
            </li>
          } @else {
            <li>{{ 'refund.ruleLast' | translate: { percent: rule.refundPercent } }}</li>
          }
        }
        @if (!hasFinalRule()) {
          <li>{{ 'refund.ruleLast' | translate: { percent: 0 } }}</li>
        }
      </ul>
    }
    <p class="small muted">{{ 'refund.feeNote' | translate }}</p>
  `,
  styles: `
    .rules {
      margin: 0 0 0.5rem;
      padding-left: 1.2rem;
      line-height: 1.6;
    }
  `,
})
export class RefundRules {
  readonly rules = input.required<readonly RefundRule[]>();
  protected readonly sorted = computed(() =>
    [...this.rules()].sort((a, b) => b.minHoursBeforeDeparture - a.minHoursBeforeDeparture),
  );
  protected readonly hasFinalRule = computed(() =>
    this.sorted().some((rule) => rule.minHoursBeforeDeparture === 0),
  );
}
