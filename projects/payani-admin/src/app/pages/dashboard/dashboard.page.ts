import { Component, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { CardModule } from 'primeng/card';
import { FleetApi, FleetSummary } from '@payani/shared/api/fleet-api';
import { TripAdminSummary, TripApi } from '@payani/shared/api/trip-api';
import { AuthService } from '../../core/auth.service';
import { NotifyService } from '../../core/notify.service';
import { Can } from '../../core/roles';

interface Stat {
  label: string;
  value: number;
  link?: string;
  attention?: boolean;
}

/** What needs attention today: the review queue and the next seven days of trips. */
@Component({
  selector: 'pa-dashboard',
  imports: [NgTemplateOutlet, RouterLink, TranslatePipe, CardModule],
  templateUrl: './dashboard.page.html',
})
export class DashboardPage {
  private readonly fleet = inject(FleetApi);
  private readonly trips = inject(TripApi);
  private readonly notify = inject(NotifyService);
  protected readonly auth = inject(AuthService);
  protected readonly canReview = this.auth.hasAnyRole(Can.review);
  protected readonly canPrice = this.auth.hasAnyRole(Can.price);

  protected readonly fleetStats = signal<Stat[]>([]);
  protected readonly tripStats = signal<Stat[]>([]);

  constructor() {
    if (!this.canReview) {
      return;
    }

    this.fleet.getAdminSummary().subscribe({
      next: (summary) => this.fleetStats.set(fleetStats(summary)),
      error: (error: unknown) => this.notify.error(error),
    });
    this.trips.getAdminSummary().subscribe({
      next: (summary) => this.tripStats.set(tripStats(summary)),
      error: (error: unknown) => this.notify.error(error),
    });
  }
}

function fleetStats(summary: FleetSummary): Stat[] {
  return [
    {
      label: 'dashboard.pendingOwners',
      value: summary.pendingOwners,
      link: '/approvals/owners',
      attention: summary.pendingOwners > 0,
    },
    {
      label: 'dashboard.pendingVehicles',
      value: summary.pendingVehicles,
      link: '/approvals/vehicles',
      attention: summary.pendingVehicles > 0,
    },
    {
      label: 'dashboard.pendingDrivers',
      value: summary.pendingDrivers,
      link: '/approvals/drivers',
      attention: summary.pendingDrivers > 0,
    },
    {
      label: 'dashboard.pendingDocuments',
      value: summary.pendingDocuments,
      link: '/approvals/documents',
      attention: summary.pendingDocuments > 0,
    },
    {
      label: 'dashboard.expiringDocuments',
      value: summary.documentsExpiringIn30Days,
      attention: summary.documentsExpiringIn30Days > 0,
    },
    { label: 'dashboard.approvedOwners', value: summary.approvedOwners },
    { label: 'dashboard.approvedVehicles', value: summary.approvedVehicles },
  ];
}

function tripStats(summary: TripAdminSummary): Stat[] {
  return [
    { label: 'dashboard.tripsToday', value: summary.tripsToday, link: '/operations/trips' },
    { label: 'dashboard.tripsNext7Days', value: summary.tripsNext7Days, link: '/operations/trips' },
    {
      label: 'dashboard.cancelledNext7Days',
      value: summary.cancelledNext7Days,
      attention: summary.cancelledNext7Days > 0,
    },
    {
      label: 'dashboard.withoutDriver',
      value: summary.tripsWithoutDriverNext7Days,
      attention: summary.tripsWithoutDriverNext7Days > 0,
    },
    { label: 'dashboard.activeOperators', value: summary.activeOperators },
    { label: 'dashboard.activeRoutes', value: summary.activeRoutes, link: '/network/routes' },
    {
      label: 'dashboard.activeSchedules',
      value: summary.activeSchedules,
      link: '/operations/schedules',
    },
    { label: 'dashboard.activeStops', value: summary.activeStops, link: '/network/stops' },
  ];
}
