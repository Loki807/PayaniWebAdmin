import { Routes } from '@angular/router';
import { signedInGuard } from './core/guards';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./pages/home/home.page').then((m) => m.HomePage) },
  {
    path: 'search',
    loadComponent: () => import('./pages/search/results.page').then((m) => m.ResultsPage),
  },
  {
    path: 'trip/:tripId',
    loadComponent: () => import('./pages/trip/trip.page').then((m) => m.TripPage),
  },
  {
    path: 'checkout',
    canActivate: [signedInGuard],
    loadComponent: () => import('./pages/checkout/checkout.page').then((m) => m.CheckoutPage),
  },
  {
    path: 'booking/:bookingId/payment',
    canActivate: [signedInGuard],
    loadComponent: () => import('./pages/payment/payment.page').then((m) => m.PaymentPage),
  },
  {
    path: 'booking/:bookingId/done',
    canActivate: [signedInGuard],
    loadComponent: () => import('./pages/payment/payment-done.page').then((m) => m.PaymentDonePage),
  },
  {
    path: 'bookings',
    canActivate: [signedInGuard],
    loadComponent: () => import('./pages/bookings/bookings.page').then((m) => m.BookingsPage),
  },
  {
    path: 'bookings/:bookingId',
    canActivate: [signedInGuard],
    loadComponent: () =>
      import('./pages/bookings/booking-detail.page').then((m) => m.BookingDetailPage),
  },
  {
    path: 'hire',
    loadComponent: () => import('./pages/hire/hire-new.page').then((m) => m.HireNewPage),
  },
  {
    path: 'hire/:requestId',
    canActivate: [signedInGuard],
    loadComponent: () => import('./pages/hire/hire-request.page').then((m) => m.HireRequestPage),
  },
  {
    path: 'sign-in',
    loadComponent: () => import('./pages/sign-in/sign-in.page').then((m) => m.SignInPage),
  },
  {
    path: 'account',
    canActivate: [signedInGuard],
    loadComponent: () => import('./pages/account/account.page').then((m) => m.AccountPage),
  },
  {
    path: 'routes',
    loadComponent: () => import('./pages/routes/routes.page').then((m) => m.RoutesPage),
  },
  {
    path: 'bus/:slug',
    data: { kind: 'bus' },
    loadComponent: () => import('./pages/routes/route.page').then((m) => m.RoutePage),
  },
  {
    path: 'van/:slug',
    data: { kind: 'van' },
    loadComponent: () => import('./pages/routes/route.page').then((m) => m.RoutePage),
  },
  {
    path: 't/:codes',
    loadComponent: () => import('./pages/ticket/ticket.page').then((m) => m.TicketPage),
  },
  {
    path: 'about',
    data: { page: 'about' },
    loadComponent: () => import('./pages/info/info.page').then((m) => m.InfoPage),
  },
  {
    path: 'faq',
    data: { page: 'faq' },
    loadComponent: () => import('./pages/info/info.page').then((m) => m.InfoPage),
  },
  {
    path: 'contact',
    data: { page: 'contact' },
    loadComponent: () => import('./pages/info/info.page').then((m) => m.InfoPage),
  },
  {
    path: 'terms',
    data: { page: 'terms' },
    loadComponent: () => import('./pages/info/info.page').then((m) => m.InfoPage),
  },
  {
    path: 'privacy',
    data: { page: 'privacy' },
    loadComponent: () => import('./pages/info/info.page').then((m) => m.InfoPage),
  },
  {
    path: 'refunds',
    data: { page: 'refunds' },
    loadComponent: () => import('./pages/info/info.page').then((m) => m.InfoPage),
  },
  {
    path: '**',
    loadComponent: () => import('./pages/not-found/not-found.page').then((m) => m.NotFoundPage),
  },
];
