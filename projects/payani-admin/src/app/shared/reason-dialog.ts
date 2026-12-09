import { Component, input, model, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { TextareaModule } from 'primeng/textarea';

/** Asks for the reason the backend needs (5-300 characters) before a reject, suspend or cancel. */
@Component({
  selector: 'pa-reason-dialog',
  imports: [FormsModule, TranslatePipe, ButtonModule, DialogModule, TextareaModule],
  template: `
    <p-dialog
      [header]="title() | translate"
      [(visible)]="visible"
      [modal]="true"
      [style]="{ width: '30rem' }"
      (onHide)="reason = ''"
    >
      <label class="field">
        <span>{{ prompt() | translate }}</span>
        <textarea
          pTextarea
          rows="4"
          [(ngModel)]="reason"
          maxlength="300"
          [autoResize]="true"
        ></textarea>
      </label>
      <ng-template #footer>
        <p-button
          [label]="'common.cancel' | translate"
          severity="secondary"
          [text]="true"
          (onClick)="visible.set(false)"
        />
        <p-button
          [label]="confirmLabel() | translate"
          severity="danger"
          [disabled]="reason.trim().length < 5"
          (onClick)="submit()"
        />
      </ng-template>
    </p-dialog>
  `,
  styles: `
    .field {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
  `,
})
export class ReasonDialog {
  readonly visible = model(false);
  readonly title = input.required<string>();
  readonly prompt = input('common.reasonPrompt');
  readonly confirmLabel = input('common.confirm');
  readonly confirmed = output<string>();

  protected reason = '';

  protected submit(): void {
    this.confirmed.emit(this.reason.trim());
    this.visible.set(false);
  }
}
