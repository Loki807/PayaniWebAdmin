import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/guards';
import { Can } from './core/roles';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login.page').then((m) => m.LoginPage),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell').then((m) => m.Shell),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () =>
          import('./pages/dashboard/dashboard.page').then((m) => m.DashboardPage),
      },
      {
        path: 'approvals',
        canActivate: [roleGuard],
        data: { roles: Can.review },
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'owners' },
          {
            path: 'documents',
            loadComponent: () =>
              import('./pages/approvals/pending-documents.page').then(
                (m) => m.PendingDocumentsPage,
              ),
          },
          {
            path: ':kind',
            loadComponent: () =>
              import('./pages/approvals/review-list.page').then((m) => m.ReviewListPage),
          },
          {
            path: ':kind/:id',
            loadComponent: () =>
              import('./pages/approvals/review-detail.page').then((m) => m.ReviewDetailPage),
          },
        ],
      },
      {
        path: 'network',
        canActivate: [roleGuard],
        data: { roles: Can.review },
        children: [
          {
            path: 'stops',
            loadComponent: () => import('./pages/network/stops.page').then((m) => m.StopsPage),
          },
          {
            path: 'routes',
            loadComponent: () => import('./pages/network/routes.page').then((m) => m.RoutesPage),
          },
          {
            path: 'routes/new',
            loadComponent: () =>
              import('./pages/network/route-editor.page').then((m) => m.RouteEditorPage),
          },
          {
            path: 'routes/:id',
            loadComponent: () =>
              import('./pages/network/route-editor.page').then((m) => m.RouteEditorPage),
          },
          {
            path: 'seat-layouts',
            loadComponent: () =>
              import('./pages/network/seat-layouts.page').then((m) => m.SeatLayoutsPage),
          },
        ],
      },
      {
        path: 'operations',
        canActivate: [roleGuard],
        data: { roles: Can.review },
        children: [
          {
            path: 'schedules',
            loadComponent: () =>
              import('./pages/operations/schedules.page').then((m) => m.SchedulesPage),
          },
          {
            path: 'trips',
            loadComponent: () => import('./pages/operations/trips.page').then((m) => m.TripsPage),
          },
          {
            path: 'transfers',
            loadComponent: () =>
              import('./pages/operations/transfers.page').then((m) => m.TransfersPage),
          },
        ],
      },
      {
        path: 'bookings',
        canActivate: [roleGuard],
        data: { roles: Can.admin },
        loadComponent: () => import('./pages/bookings/bookings.page').then((m) => m.BookingsPage),
      },
      {
        path: 'payments',
        canActivate: [roleGuard],
        data: { roles: Can.admin },
        loadComponent: () => import('./pages/payments/payments.page').then((m) => m.PaymentsPage),
      },
      {
        path: 'payment-settings',
        canActivate: [roleGuard],
        data: { roles: Can.admin },
        loadComponent: () =>
          import('./pages/payments/payment-settings.page').then((m) => m.PaymentSettingsPage),
      },
      {
        path: 'payouts',
        canActivate: [roleGuard],
        data: { roles: Can.finance },
        loadComponent: () => import('./pages/payouts/payouts.page').then((m) => m.PayoutsPage),
      },
      {
        path: 'promo-codes',
        canActivate: [roleGuard],
        data: { roles: Can.admin },
        loadComponent: () =>
          import('./pages/marketing/promo-codes.page').then((m) => m.PromoCodesPage),
      },
      {
        path: 'campaigns',
        canActivate: [roleGuard],
        data: { roles: Can.admin },
        loadComponent: () =>
          import('./pages/marketing/campaigns.page').then((m) => m.CampaignsPage),
      },
      {
        path: 'notifications',
        canActivate: [roleGuard],
        data: { roles: Can.admin },
        loadComponent: () =>
          import('./pages/notifications/notifications.page').then((m) => m.NotificationsPage),
      },
      {
        path: 'pricing',
        loadComponent: () => import('./pages/pricing/pricing.page').then((m) => m.PricingPage),
      },
      {
        path: 'users',
        canActivate: [roleGuard],
        data: { roles: Can.review },
        loadComponent: () => import('./pages/users/users.page').then((m) => m.UsersPage),
      },
      {
        path: 'audit-log',
        canActivate: [roleGuard],
        data: { roles: Can.superAdmin },
        loadComponent: () => import('./pages/users/audit-log.page').then((m) => m.AuditLogPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
