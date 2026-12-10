import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TextareaModule } from 'primeng/textarea';
import {
  AdminBookingListItem,
  BookingAdminSummary,
  BookingApi,
  BookingResponse,
  BookingStatus,
  PaymentMethod,
  PaymentState,
} from '@payani/shared/api/booking-api';
import { AuthService } from '../../core/auth.service';
import {
  bookingStatusKey,
  bookingStatusSeverity,
  enumOptions,
  paymentMethodKey,
  paymentStateKey,
  paymentStateSeverity,
  toIsoDate,
} from '../../core/labels';
import { NotifyService } from '../../core/notify.service';
import { Can } from '../../core/roles';

const SriLankaTimeZone = '+0530';

/**
 * The booking desk: today's numbers, search by reference, phone, name or email, a booking's passengers and
 * tickets, cancel with the policy or a full refund (operations), and record cash collected (finance).
 */
@Component({
  selector: 'pa-bookings',
  imports: [
    DatePipe,
    DecimalPipe,
    FormsModule,
    TranslatePipe,
    ButtonModule,
    CheckboxModule,
    DatePickerModule,
    DialogModule,
    InputTextModule,
    SelectModule,
    TableModule,
    TagModule,
    TextareaModule,
  ],
  templateUrl: './bookings.page.html',
})
export class BookingsPage implements OnInit {
  private readonly api = inject(BookingApi);
  private readonly notify = inject(NotifyService);
  private readonly changes = inject(ChangeDetectorRef);
  private readonly auth = inject(AuthService);
  protected readonly canOperate = this.auth.hasAnyRole(Can.operate);
  protected readonly canFinance = this.auth.hasAnyRole(Can.finance);

  protected readonly statusKey = bookingStatusKey;
  protected readonly statusSeverity = bookingStatusSeverity;
  protected readonly stateKey = paymentStateKey;
  protected readonly stateSeverity = paymentStateSeverity;
  protected readonly methodKey = paymentMethodKey;
  protected readonly statusOptions = enumOptions(BookingStatus, 'enums.bookingStatus');
  protected readonly stateOptions = enumOptions(PaymentState, 'enums.paymentState');
  protected readonly methodOptions = enumOptions(PaymentMethod, 'enums.paymentMethod');
  protected readonly timeZone = SriLankaTimeZone;

  protected readonly bookings = signal<AdminBookingListItem[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly summary = signal<BookingAdminSummary | null>(null);
  protected readonly detail = signal<BookingResponse | null>(null);
  protected readonly busy = signal(false);

  protected search = '';
  protected status: BookingStatus | null = null;
  protected paymentState: PaymentState | null = null;
  protected paymentMethod: PaymentMethod | null = null;
  protected dates: Date[] = [];
  protected first = 0;
  protected pageSize = 25;

  protected detailOpen = false;
  protected cancelOpen = false;
  protected cancelReason = '';
  protected fullRefund = false;

  ngOnInit(): void {
    this.loadSummary();
  }

  protected loadSummary(): void {
    this.api.getAdminSummary().subscribe({
      next: (summary) => this.summary.set(summary),
      error: (error: unknown) => this.notify.error(error),
    });
  }

  protected load(event?: TableLazyLoadEvent): void {
    if (event) {
      this.first = event.first ?? 0;
      this.pageSize = event.rows ?? this.pageSize;
    }

    const [from, to] = this.dates;
    this.loading.set(true);
    this.api
      .getAdminBookings(
        this.search.trim() || undefined,
        this.status ?? undefined,
        this.paymentState ?? undefined,
        this.paymentMethod ?? undefined,
        undefined,
        undefined,
        from ? toIsoDate(from) : undefined,
        to ? toIsoDate(to) : from ? toIsoDate(from) : undefined,
        Math.floor(this.first / this.pageSize) + 1,
        this.pageSize,
      )
      .subscribe({
        next: (result) => {
          this.bookings.set(result.items);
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

  protected open(booking: AdminBookingListItem): void {
    this.detail.set(null);
    this.detailOpen = true;
    this.api.getAdminBookingsByBookingId(booking.id).subscribe({
      next: (detail) => this.detail.set(detail),
      error: (error: unknown) => {
        this.detailOpen = false;
        this.changes.markForCheck();
        this.notify.error(error);
      },
    });
  }

  protected canCancel(booking: BookingResponse): boolean {
    return (
      this.canOperate &&
      (booking.status === BookingStatus.Pending || booking.status === BookingStatus.Confirmed) &&
      new Date(booking.departureUtc).getTime() > Date.now()
    );
  }

  protected canCollect(booking: BookingResponse): boolean {
    return this.canFinance && booking.paymentState === PaymentState.CashDue;
  }

  protected askCancel(): void {
    this.cancelReason = '';
    this.fullRefund = false;
    this.cancelOpen = true;
  }

  protected cancel(): void {
    const booking = this.detail();
    if (!booking) {
      return;
    }

    this.busy.set(true);
    this.api
      .postAdminBookingsByBookingIdCancel(booking.id, {
        reason: this.cancelReason.trim(),
        fullRefund: this.fullRefund,
      })
      .subscribe({
        next: (updated) =>
          this.done(updated, 'bookings.cancelled', { amount: updated.refundAmount }),
        error: (error: unknown) => this.failed(error),
      });
  }

  protected collectCash(): void {
    const booking = this.detail();
    if (!booking) {
      return;
    }

    this.busy.set(true);
    this.api.postAdminBookingsByBookingIdCashCollected(booking.id).subscribe({
      next: (updated) => this.done(updated, 'bookings.cashRecorded'),
      error: (error: unknown) => this.failed(error),
    });
  }

  private done(updated: BookingResponse, message: string, params?: Record<string, unknown>): void {
    this.busy.set(false);
    this.cancelOpen = false;
    this.detail.set(updated);
    this.changes.markForCheck();
    this.notify.success(message, params);
    this.load();
    this.loadSummary();
  }

  private failed(error: unknown): void {
    this.busy.set(false);
    this.notify.error(error);
  }
}
