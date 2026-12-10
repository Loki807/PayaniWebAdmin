import { Component, inject, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { DocumentResponse, FleetApi } from '@payani/shared/api/fleet-api';
import { NotifyService } from '../../core/notify.service';
import { DocumentTable } from '../../shared/document-table';

/** Every uploaded document still waiting for a decision, oldest first. */
@Component({
  selector: 'pa-pending-documents',
  imports: [TranslatePipe, DocumentTable],
  template: `
    <div class="page-header">
      <h1>{{ 'nav.documents' | translate }}</h1>
      <span class="muted">{{ 'documents.pendingCount' | translate: { count: total() } }}</span>
    </div>
    <pa-document-table [documents]="documents()" (changed)="load()" />
  `,
})
export class PendingDocumentsPage {
  private readonly api = inject(FleetApi);
  private readonly notify = inject(NotifyService);
  protected readonly documents = signal<DocumentResponse[]>([]);
  protected readonly total = signal(0);

  constructor() {
    this.load();
  }

  protected load(): void {
    this.api.getAdminDocumentsPending(1, 100).subscribe({
      next: (page) => {
        this.documents.set(page.items);
        this.total.set(page.totalCount);
      },
      error: (error: unknown) => this.notify.error(error),
    });
  }
}
