import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectorRef, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TextareaModule } from 'primeng/textarea';
import { TranslateService } from '@ngx-translate/core';
import {
  PaymentApi,
  PayoutDetail,
  PayoutListItem,
  PayoutStatus,
} from '@payani/shared/api/payment-api';
import {
  enumOptions,
  ledgerTypeKey,
  payoutStatusKey,
  payoutStatusSeverity,
} from '../../core/labels';
import { NotifyService } from '../../core/notify.service';
import { saveFile } from '../../shared/download';
import { lastWeekStart, mondayOf, weekIsOver, weekStartIso } from './payout-week';

const SriLankaTimeZone = '+0530';

type Action = 'paid' | 'failed' | 'cancel';

/** What Finance may do with a payout in each status (same rules as the Payment Service). */
export function payoutActions(status: PayoutStatus): {
  approve: boolean;
  paid: boolean;
  failed: boolean;
  cancel: boolean;
} {
  return {
    approve: status === PayoutStatus.Draft,
    paid: status === PayoutStatus.Approved,
    failed: status === PayoutStatus.Approved,
    cancel: status === PayoutStatus.Draft || status === PayoutStatus.Approved,
  };
}

/**
 * Weekly owner payouts (Monday to Sunday, Sri Lanka time). Finance makes the week's payouts (the job also does it
 * every Monday at 03:00), downloads the bank settlement sheet, approves each payout, pays it by bank transfer and
 * records the bank reference. A failed or cancelled payout releases its ledger lines for the next run.
 */
@Component({
  selector: 'pa-payouts',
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
    TagModule,
    TextareaModule,
  ],
  templateUrl: './payouts.page.html',
})
export class PayoutsPage {
  private readonly api = inject(PaymentApi);
  private readonly notify = inject(NotifyService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly translate = inject(TranslateService);
  private readonly changes = inject(ChangeDetectorRef);

  protected readonly timeZone = SriLankaTimeZone;
  protected readonly statusKey = payoutStatusKey;
  protected readonly statusSeverity = payoutStatusSeverity;
  protected readonly ledgerKey = ledgerTypeKey;
  protected readonly actionsFor = payoutActions;
  protected readonly statusOptions = enumOptions(PayoutStatus, 'enums.payoutStatus');

  protected readonly payouts = signal<PayoutListItem[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly busy = signal(false);
  protected readonly detail = signal<PayoutDetail | null>(null);
  protected readonly weekTotal = computed(() =>
    this.payouts().reduce((sum, payout) => sum + payout.netAmount, 0),
  );

  protected week: Date = lastWeekStart();
  protected status: PayoutStatus | null = null;
  protected first = 0;
  protected rows = 25;

  protected detailOpen = false;
  protected actionOpen = false;
  protected action: Action = 'paid';
  protected actionText = '';

  protected get weekStart(): string {
    return weekStartIso(this.week);
  }

  protected get weekEnd(): Date {
    const end = mondayOf(this.week);
    end.setDate(end.getDate() + 6);
    return end;
  }

  protected get canGenerate(): boolean {
    return weekIsOver(mondayOf(this.week));
  }

  protected load(event?: TableLazyLoadEvent): void {
    if (event) {
      this.first = event.first ?? 0;
      this.rows = event.rows ?? this.rows;
    }

    this.loading.set(true);
    this.api
      .getAdminPayouts(
        this.status ?? undefined,
        this.weekStart,
        undefined,
        Math.floor(this.first / this.rows) + 1,
        this.rows,
      )
      .subscribe({
        next: (result) => {
          this.payouts.set(result.items);
          this.total.set(result.totalCount);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.loading.set(false);
          this.notify.error(error);
        },
      });
  }

  protected pickWeek(date: Date): void {
    this.week = mondayOf(date);
    this.first = 0;
    this.load();
  }

  protected filter(): void {
    this.first = 0;
    this.load();
  }

  protected generate(): void {
    this.confirmation.confirm({
      header: this.translate.instant('payouts.generate'),
      message: this.translate.instant('payouts.generateConfirm', { week: this.weekStart }),
      ...this.buttons('payouts.generate'),
      accept: () => {
        this.busy.set(true);
        this.api.postAdminPayoutsGenerate({ weekStart: this.weekStart }).subscribe({
          next: (run) => {
            this.busy.set(false);
            this.notify.success('payouts.generated', {
              created: run.created,
              already: run.alreadyMade,
              carried: run.carriedOver,
            });
            this.load();
          },
          error: (error: unknown) => {
            this.busy.set(false);
            this.notify.error(error);
          },
        });
      },
    });
  }

  protected downloadReport(): void {
    this.busy.set(true);
    this.api.getAdminPayoutsReport(this.weekStart).subscribe({
      next: (file) => {
        this.busy.set(false);
        saveFile(file, `payani-payouts-${this.weekStart}.csv`);
      },
      error: (error: unknown) => {
        this.busy.set(false);
        this.notify.error(error);
      },
    });
  }

  protected open(payout: PayoutListItem): void {
    this.detail.set(null);
    this.detailOpen = true;
    this.api.getAdminPayoutsByPayoutId(payout.id).subscribe({
      next: (detail) => this.detail.set(detail),
      error: (error: unknown) => {
        this.detailOpen = false;
        this.changes.markForCheck();
        this.notify.error(error);
      },
    });
  }

  protected approve(payout: PayoutListItem): void {
    this.confirmation.confirm({
      header: this.translate.instant('payouts.approve'),
      message: this.translate.instant('payouts.approveConfirm', {
        owner: payout.ownerName ?? payout.ownerId,
        amount: `${payout.currency} ${payout.netAmount.toFixed(2)}`,
      }),
      ...this.buttons('payouts.approve'),
      accept: () =>
        this.run(this.api.postAdminPayoutsByPayoutIdApprove(payout.id), 'payouts.approved'),
    });
  }

  protected startAction(action: Action): void {
    this.action = action;
    this.actionText = '';
    this.actionOpen = true;
  }

  protected submitAction(): void {
    const payout = this.detail()?.payout;
    const text = this.actionText.trim();
    if (!payout || !text) {
      return;
    }

    const request =
      this.action === 'paid'
        ? this.api.postAdminPayoutsByPayoutIdPaid(payout.id, { bankReference: text })
        : this.action === 'failed'
          ? this.api.postAdminPayoutsByPayoutIdFailed(payout.id, { notes: text })
          : this.api.postAdminPayoutsByPayoutIdCancel(payout.id, { notes: text });
    const done =
      this.action === 'paid'
        ? 'payouts.markedPaid'
        : this.action === 'failed'
          ? 'payouts.markedFailed'
          : 'payouts.cancelled';
    this.run(request, done, () => {
      this.actionOpen = false;
      this.changes.markForCheck();
    });
  }

  private buttons(acceptKey: string) {
    return {
      acceptButtonProps: { label: this.translate.instant(acceptKey) },
      rejectButtonProps: {
        label: this.translate.instant('common.cancel'),
        severity: 'secondary',
        text: true,
      },
    };
  }

  private run(
    request: ReturnType<PaymentApi['postAdminPayoutsByPayoutIdApprove']>,
    done: string,
    after?: () => void,
  ): void {
    this.busy.set(true);
    request.subscribe({
      next: (detail) => {
        this.busy.set(false);
        this.notify.success(done);
        if (this.detailOpen) {
          this.detail.set(detail);
        }
        after?.();
        this.load();
      },
      error: (error: unknown) => {
        this.busy.set(false);
        this.notify.error(error);
      },
    });
  }
}
