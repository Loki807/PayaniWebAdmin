import { HttpClient } from '@angular/common/http';
import { Component, OnDestroy, inject, input, model, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { TranslatePipe } from '@ngx-translate/core';
import { DialogModule } from 'primeng/dialog';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { DocumentResponse } from '@payani/shared/api/fleet-api';
import { NotifyService } from '../core/notify.service';
import { environment } from '../../environments/environment';
import { documentTypeKey } from '../core/labels';

/** Shows an uploaded document (image or PDF) fetched with the admin's token. */
@Component({
  selector: 'pa-document-viewer',
  imports: [TranslatePipe, DialogModule, ProgressSpinnerModule],
  template: `
    <p-dialog
      [header]="
        document()
          ? (typeKey(document()!.documentType) | translate) + ' - ' + document()!.fileName
          : ''
      "
      [(visible)]="visible"
      [modal]="true"
      [maximizable]="true"
      [style]="{ width: '60rem', height: '80vh' }"
      (onShow)="load()"
      (onHide)="release()"
    >
      @if (url(); as safe) {
        @if (isPdf()) {
          <iframe [src]="safe" title="document" class="frame"></iframe>
        } @else {
          <img [src]="safe" alt="document" class="image" />
        }
      } @else {
        <p-progressspinner />
      }
    </p-dialog>
  `,
  styles: `
    .frame {
      width: 100%;
      height: 70vh;
      border: 0;
    }

    .image {
      max-width: 100%;
    }
  `,
})
export class DocumentViewer implements OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly notify = inject(NotifyService);
  private objectUrl: string | null = null;

  readonly visible = model(false);
  readonly document = input<DocumentResponse | null>(null);
  protected readonly url = signal<SafeResourceUrl | null>(null);
  protected readonly isPdf = signal(false);
  protected readonly typeKey = documentTypeKey;

  protected load(): void {
    const document = this.document();
    if (!document) {
      return;
    }

    this.isPdf.set(document.contentType === 'application/pdf');
    this.http
      .get(`${environment.apiBaseUrl}/api/fleet/admin/documents/${document.id}/file`, {
        responseType: 'blob',
      })
      .subscribe({
        next: (blob) => {
          this.objectUrl = URL.createObjectURL(blob);
          this.url.set(this.sanitizer.bypassSecurityTrustResourceUrl(this.objectUrl));
        },
        error: (error: unknown) => this.notify.error(error),
      });
  }

  protected release(): void {
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }

    this.url.set(null);
  }

  ngOnDestroy(): void {
    this.release();
  }
}
