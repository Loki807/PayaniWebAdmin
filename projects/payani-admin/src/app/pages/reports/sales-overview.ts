import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { TableModule } from 'primeng/table';
import { DashboardResponse, ReportingApi, SalesTotals } from '@payani/shared/api/reporting-api';
import { AuthService } from '../../core/auth.service';
import { toIsoDate, tripTypeKey } from '../../core/labels';
import { NotifyService } from '../../core/notify.service';
import { Can } from '../../core/roles';
import { saveFile } from '../../shared/download';
import { SalesChart } from './sales-chart';

export interface Kpi {
  label: string;
  value: number;
  money: boolean;
  /** Change against the previous period of the same length, in percent; null when there is nothing to compare. */
  change: number | null;
  /** True when a rise is bad news (cancellations, refunds). */
  inverse?: boolean;
}

/** Percent change from the previous period, or null when the previous period had nothing. */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) {
    return null;
  }

  return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
}

export function kpis(current: SalesTotals, previous: SalesTotals): Kpi[] {
  const kpi = (label: string, key: keyof SalesTotals, money: boolean, inverse = false): Kpi => ({
    label,
    value: current[key],
    money,
    change: percentChange(current[key], previous[key]),
    inverse,
  });

  return [
    kpi('reports.sales', 'sales', true),
    kpi('reports.platformRevenue', 'platformRevenue', true),
    kpi('reports.bookings', 'bookings', false),
    kpi('reports.seats', 'seats', false),
    kpi('reports.commission', 'commission', true),
    kpi('reports.bookingFees', 'bookingFees', true),
    kpi('reports.discounts', 'discounts', true, true),
    kpi('reports.refunds', 'refunds', true, true),
    kpi('reports.cancellations', 'cancellations', false, true),
    kpi('reports.online', 'online', true),
    kpi('reports.cash', 'cash', true),
  ];
}

/**
 * Sales for a date range (default: the last 30 days, Sri Lanka time) from the Reporting Service: totals against
 * the previous period, daily sales, trip types, top routes and top operators. Finance can export the bookings.
 */
@Component({
  selector: 'pa-sales-overview',
  imports: [
    DecimalPipe,
    FormsModule,
    TranslatePipe,
    ButtonModule,
    DatePickerModule,
    TableModule,
    SalesChart,
  ],
  templateUrl: './sales-overview.html',
})
export class SalesOverview {
  private readonly api = inject(ReportingApi);
  private readonly notify = inject(NotifyService);
  private readonly auth = inject(AuthService);
  protected readonly canExport = this.auth.hasAnyRole(Can.finance);
  protected readonly canRebuild = this.auth.hasAnyRole(Can.superAdmin);
  protected readonly tripTypeKey = tripTypeKey;

  protected readonly report = signal<DashboardResponse | null>(null);
  protected readonly loading = signal(false);
  protected readonly exporting = signal(false);
  protected readonly rebuilding = signal(false);
  protected readonly kpis = computed(() => {
    const report = this.report();
    return report ? kpis(report.totals, report.previousPeriod) : [];
  });

  protected dates: Date[] = defaultRange();

  constructor() {
    this.load();
  }

  protected load(): void {
    const range = this.range();
    if (!range) {
      return;
    }

    this.loading.set(true);
    this.api.getAdminDashboard(range.from, range.to).subscribe({
      next: (report) => {
        this.report.set(report);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.notify.error(error);
      },
    });
  }

  protected exportCsv(): void {
    const range = this.range();
    if (!range) {
      return;
    }

    this.exporting.set(true);
    this.api.getAdminBookingsCsv(range.from, range.to).subscribe({
      next: (file) => {
        this.exporting.set(false);
        saveFile(file, `payani-bookings-${range.from}-${range.to}.csv`);
      },
      error: (error: unknown) => {
        this.exporting.set(false);
        this.notify.error(error);
      },
    });
  }

  /** Recomputes the daily summaries of the range from the booking facts (after a data fix). */
  protected rebuild(): void {
    const range = this.range();
    if (!range) {
      return;
    }

    this.rebuilding.set(true);
    this.api.postAdminRebuild({ from: range.from, to: range.to }).subscribe({
      next: (result) => {
        this.rebuilding.set(false);
        this.notify.success('reports.rebuilt', { rows: result.rows });
        this.load();
      },
      error: (error: unknown) => {
        this.rebuilding.set(false);
        this.notify.error(error);
      },
    });
  }

  private range(): { from: string; to: string } | null {
    const [from, to] = this.dates;
    if (!from) {
      return null;
    }

    return { from: toIsoDate(from), to: toIsoDate(to ?? from) };
  }
}

function defaultRange(): Date[] {
  const to = new Date();
  const from = new Date(to);
  from.setDate(to.getDate() - 29);
  return [from, to];
}
