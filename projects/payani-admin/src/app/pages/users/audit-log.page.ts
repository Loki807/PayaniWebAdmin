import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { DatePickerModule } from 'primeng/datepicker';
import { InputTextModule } from 'primeng/inputtext';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { AuditLogItem, IdentityApi } from '@payani/shared/api/identity-api';
import { NotifyService } from '../../core/notify.service';

/** Who did what: sign-ins, role changes, blocks and other admin actions. SuperAdmin only. */
@Component({
  selector: 'pa-audit-log',
  imports: [DatePipe, FormsModule, TranslatePipe, DatePickerModule, InputTextModule, TableModule],
  templateUrl: './audit-log.page.html',
})
export class AuditLogPage {
  private readonly api = inject(IdentityApi);
  private readonly notify = inject(NotifyService);

  protected readonly entries = signal<AuditLogItem[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected entityType = '';
  protected entityId = '';
  protected dates: Date[] = [];
  protected first = 0;
  protected pageSize = 50;

  protected load(event?: TableLazyLoadEvent): void {
    if (event) {
      this.first = event.first ?? 0;
      this.pageSize = event.rows ?? this.pageSize;
    }

    const [from, to] = this.dates;
    const toEnd = to
      ? new Date(to.getFullYear(), to.getMonth(), to.getDate() + 1)
      : from
        ? new Date(from.getFullYear(), from.getMonth(), from.getDate() + 1)
        : undefined;
    this.loading.set(true);
    this.api
      .getAdminAuditLog(
        this.entityType.trim() || undefined,
        this.entityId.trim() || undefined,
        undefined,
        from?.toISOString(),
        toEnd?.toISOString(),
        Math.floor(this.first / this.pageSize) + 1,
        this.pageSize,
      )
      .subscribe({
        next: (result) => {
          this.entries.set(result.items);
          this.total.set(result.totalCount);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.loading.set(false);
          this.notify.error(error);
        },
      });
  }

  protected filter(): void {
    if (this.dates.length === 2 && !this.dates[1]) {
      return;
    }

    this.first = 0;
    this.load();
  }
}
