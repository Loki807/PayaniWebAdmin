import { Injectable, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { describeProblem } from './problem';

/** Toasts for results and API errors. */
@Injectable({ providedIn: 'root' })
export class NotifyService {
  private readonly messages = inject(MessageService);
  private readonly translate = inject(TranslateService);

  success(key: string, params?: Record<string, unknown>): void {
    this.messages.add({
      severity: 'success',
      summary: this.translate.instant(key, params),
      life: 3000,
    });
  }

  error(error: unknown): void {
    const problem = describeProblem(error);
    const summary =
      problem.status === 403
        ? this.translate.instant('errors.forbidden')
        : this.translate.instant(problem.title);
    this.messages.add({
      severity: 'error',
      summary,
      detail: problem.details.join('\n'),
      life: 8000,
    });
  }
}
