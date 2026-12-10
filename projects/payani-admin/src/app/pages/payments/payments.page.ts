import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TabsModule } from 'primeng/tabs';
import { TagModule } from 'primeng/tag';
import {
  PaymentAdminSummary,
  PaymentApi,
  PaymentDetail,
  PaymentListItem,
  PaymentStatus,
  RefundListItem,
  RefundStatus,
} from '@payani/shared/api/payment-api';
import { AuthService } from '../../core/auth.service';
import {
  enumOptions,
  paymentMethodKey,
  paymentStatusKey,
  paymentStatusSeverity,
  refundStatusKey,
  refundStatusSeverity,
  toIsoDate,
} from '../../core/labels';
import { NotifyService } from '../../core/notify.service';
import { Can } from '../../core/roles';

const SriLankaTimeZone = '+0530';

/** PayHere payments with the notifications received for each, and refunds (finance can retry failed ones). */
@Component({
  selector: 'pa-payments',
  imports: [
    DatePipe,
    DecimalPipe,
    FormsModule,
    TranslatePipe,
    ButtonModule,
    DatePickerModule,
    DialogModule,
    InputTextModule,
    SelectModule,
    TableModule,
    TabsModule,
    TagModule,
  ],
  templateUrl: './payments.page.html',
})
export class PaymentsPage implements OnInit {
  private readonly api = inject(PaymentApi);
  private readonly notify = inject(NotifyService);
  private readonly changes = inject(ChangeDetectorRef);
  protected readonly canFinance = inject(AuthService).hasAnyRole(Can.finance);

  protected readonly paymentKey = paymentStatusKey;
  protected readonly paymentSeverity = paymentStatusSeverity;
  protected readonly refundKey = refundStatusKey;
  protected readonly refundSeverity = refundStatusSeverity;
  protected readonly methodKey = paymentMethodKey;
  protected readonly paymentStatusOptions = enumOptions(PaymentStatus, 'enums.paymentStatus');
  protected readonly refundStatusOptions = enumOptions(RefundStatus, 'enums.refundStatus');
  protected readonly timeZone = SriLankaTimeZone;
  protected readonly failed = RefundStatus.Failed;

  protected readonly summary = signal<PaymentAdminSummary | null>(null);
  protected readonly payments = signal<PaymentListItem[]>([]);
  protected readonly paymentTotal = signal(0);
  protected readonly paymentsLoading = signal(false);
  protected readonly refunds = signal<RefundListItem[]>([]);
  protected readonly refundTotal = signal(0);
  protected readonly refundsLoading = signal(false);
  protected readonly detail = signal<PaymentDetail | null>(null);
  protected readonly retrying = signal<string | null>(null);

  protected search = '';
  protected paymentStatus: PaymentStatus | null = null;
  protected dates: Date[] = [];
  protected paymentFirst = 0;
  protected paymentRows = 25;

  protected refundStatus: RefundStatus | null = null;
  protected refundFirst = 0;
  protected refundRows = 25;

  protected detailOpen = false;

  ngOnInit(): void {
    this.loadSummary();
  }

  protected loadSummary(): void {
    this.api.getAdminSummary().subscribe({
      next: (summary) => this.summary.set(summary),
      error: (error: unknown) => this.notify.error(error),
    });
  }

  protected loadPayments(event?: TableLazyLoadEvent): void {
    if (event) {
      this.paymentFirst = event.first ?? 0;
      this.paymentRows = event.rows ?? this.paymentRows;
    }

    const [from, to] = this.dates;
    this.paymentsLoading.set(true);
    this.api
      .getAdminPayments(
        this.search.trim() || undefined,
        this.paymentStatus ?? undefined,
        from ? toIsoDate(from) : undefined,
        to ? toIsoDate(to) : from ? toIsoDate(from) : undefined,
        Math.floor(this.paymentFirst / this.paymentRows) + 1,
        this.paymentRows,
      )
      .subscribe({
        next: (result) => {
          this.payments.set(result.items);
          this.paymentTotal.set(result.totalCount);
          this.paymentsLoading.set(false);
        },
        error: (error: unknown) => {
          this.paymentsLoading.set(false);
          this.notify.error(error);
        },
      });
  }

  protected filterPayments(): void {
    if (this.dates.length === 2 && !this.dates[1]) {
      return;
    }

    this.paymentFirst = 0;
    this.loadPayments();
  }

  protected loadRefunds(event?: TableLazyLoadEvent): void {
    if (event) {
      this.refundFirst = event.first ?? 0;
      this.refundRows = event.rows ?? this.refundRows;
    }

    this.refundsLoading.set(true);
    this.api
      .getAdminRefunds(
        this.refundStatus ?? undefined,
        Math.floor(this.refundFirst / this.refundRows) + 1,
        this.refundRows,
      )
      .subscribe({
        next: (result) => {
          this.refunds.set(result.items);
          this.refundTotal.set(result.totalCount);
          this.refundsLoading.set(false);
        },
        error: (error: unknown) => {
          this.refundsLoading.set(false);
          this.notify.error(error);
        },
      });
  }

  protected filterRefunds(): void {
    this.refundFirst = 0;
    this.loadRefunds();
  }

  protected open(paymentId: string): void {
    this.detail.set(null);
    this.detailOpen = true;
    this.api.getAdminPaymentsByPaymentId(paymentId).subscribe({
      next: (detail) => this.detail.set(detail),
      error: (error: unknown) => {
        this.detailOpen = false;
        this.changes.markForCheck();
        this.notify.error(error);
      },
    });
  }

  protected retry(refund: RefundListItem): void {
    this.retrying.set(refund.id);
    this.api.postAdminRefundsByRefundIdRetry(refund.id).subscribe({
      next: () => {
        this.retrying.set(null);
        this.notify.success('payments.retried');
        this.loadRefunds();
        this.loadSummary();
      },
      error: (error: unknown) => {
        this.retrying.set(null);
        this.notify.error(error);
      },
    });
  }
}
