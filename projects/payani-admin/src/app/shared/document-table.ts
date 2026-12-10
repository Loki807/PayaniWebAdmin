import { DatePipe } from '@angular/common';
import { Component, inject, input, output, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { DocumentResponse, DocumentStatus, FleetApi } from '@payani/shared/api/fleet-api';
import { AuthService } from '../core/auth.service';
import { documentStatusKey, documentTypeKey } from '../core/labels';
import { NotifyService } from '../core/notify.service';
import { Can } from '../core/roles';
import { DocumentViewer } from './document-viewer';
import { ReasonDialog } from './reason-dialog';

/** Documents of an owner, vehicle or driver, with view, accept and reject. */
@Component({
  selector: 'pa-document-table',
  imports: [
    DatePipe,
    TranslatePipe,
    ButtonModule,
    TableModule,
    TagModule,
    DocumentViewer,
    ReasonDialog,
  ],
  template: `
    <p-table [value]="documents()" size="small" dataKey="id">
      <ng-template #header>
        <tr>
          <th>{{ 'documents.type' | translate }}</th>
          <th>{{ 'documents.number' | translate }}</th>
          <th>{{ 'documents.expiresOn' | translate }}</th>
          <th>{{ 'documents.uploadedAt' | translate }}</th>
          <th>{{ 'common.status' | translate }}</th>
          <th></th>
        </tr>
      </ng-template>
      <ng-template #body let-document>
        <tr>
          <td>{{ typeKey(document.documentType) | translate }}</td>
          <td>{{ document.documentNumber }}</td>
          <td [class.expired]="document.isExpired">{{ document.expiresOn }}</td>
          <td>{{ document.uploadedAt | date: 'medium' }}</td>
          <td>
            <p-tag
              [value]="statusKey(document.status) | translate"
              [severity]="severity(document.status)"
            />
            @if (document.rejectionReason) {
              <div class="muted">{{ document.rejectionReason }}</div>
            }
          </td>
          <td class="actions">
            <p-button
              icon="pi pi-eye"
              [text]="true"
              [ariaLabel]="'common.view' | translate"
              (onClick)="view(document)"
            />
            @if (canOperate && document.status === pending) {
              <p-button
                icon="pi pi-check"
                severity="success"
                [text]="true"
                [ariaLabel]="'documents.accept' | translate"
                (onClick)="accept(document)"
              />
              <p-button
                icon="pi pi-times"
                severity="danger"
                [text]="true"
                [ariaLabel]="'documents.reject' | translate"
                (onClick)="startReject(document)"
              />
            }
          </td>
        </tr>
      </ng-template>
      <ng-template #emptymessage>
        <tr>
          <td colspan="6" class="muted">{{ 'documents.none' | translate }}</td>
        </tr>
      </ng-template>
    </p-table>
    <pa-document-viewer [(visible)]="viewerOpen" [document]="selected()" />
    <pa-reason-dialog
      [(visible)]="rejectOpen"
      title="documents.reject"
      (confirmed)="reject($event)"
    />
  `,
  styles: `
    .expired {
      color: var(--p-red-600);
    }
  `,
})
export class DocumentTable {
  private readonly api = inject(FleetApi);
  private readonly notify = inject(NotifyService);
  protected readonly canOperate = inject(AuthService).hasAnyRole(Can.operate);
  protected readonly pending = DocumentStatus.Pending;
  protected readonly typeKey = documentTypeKey;
  protected readonly statusKey = documentStatusKey;

  readonly documents = input<DocumentResponse[]>([]);
  /** Raised after a document was accepted or rejected, so the parent reloads. */
  readonly changed = output<void>();

  protected readonly selected = signal<DocumentResponse | null>(null);
  protected viewerOpen = false;
  protected rejectOpen = false;

  protected severity(status: DocumentStatus) {
    return status === DocumentStatus.Accepted
      ? 'success'
      : status === DocumentStatus.Rejected
        ? 'danger'
        : 'warn';
  }

  protected view(document: DocumentResponse): void {
    this.selected.set(document);
    this.viewerOpen = true;
  }

  protected accept(document: DocumentResponse): void {
    this.api.postAdminDocumentsByDocumentIdAccept(document.id).subscribe({
      next: () => {
        this.notify.success('documents.accepted');
        this.changed.emit();
      },
      error: (error: unknown) => this.notify.error(error),
    });
  }

  protected startReject(document: DocumentResponse): void {
    this.selected.set(document);
    this.rejectOpen = true;
  }

  protected reject(reason: string): void {
    const document = this.selected();
    if (!document) {
      return;
    }

    this.api.postAdminDocumentsByDocumentIdReject(document.id, { reason }).subscribe({
      next: () => {
        this.notify.success('documents.rejected');
        this.changed.emit();
      },
      error: (error: unknown) => this.notify.error(error),
    });
  }
}
