import { Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { AuthService } from '../core/auth.service';
import { LanguageCode, LanguageService, Languages } from '../core/language.service';
import { AdminRole, Can } from '../core/roles';

interface NavItem {
  label: string;
  icon: string;
  link: string;
  roles: readonly AdminRole[];
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const groups: NavGroup[] = [
  {
    label: 'nav.overview',
    items: [{ label: 'nav.dashboard', icon: 'pi pi-home', link: '/', roles: Can.admin }],
  },
  {
    label: 'nav.approvals',
    items: [
      {
        label: 'nav.owners',
        icon: 'pi pi-briefcase',
        link: '/approvals/owners',
        roles: Can.review,
      },
      { label: 'nav.vehicles', icon: 'pi pi-car', link: '/approvals/vehicles', roles: Can.review },
      {
        label: 'nav.drivers',
        icon: 'pi pi-id-card',
        link: '/approvals/drivers',
        roles: Can.review,
      },
      {
        label: 'nav.documents',
        icon: 'pi pi-file-check',
        link: '/approvals/documents',
        roles: Can.review,
      },
    ],
  },
  {
    label: 'nav.network',
    items: [
      { label: 'nav.stops', icon: 'pi pi-map-marker', link: '/network/stops', roles: Can.review },
      { label: 'nav.routes', icon: 'pi pi-directions', link: '/network/routes', roles: Can.review },
      {
        label: 'nav.seatLayouts',
        icon: 'pi pi-th-large',
        link: '/network/seat-layouts',
        roles: Can.review,
      },
    ],
  },
  {
    label: 'nav.operations',
    items: [
      {
        label: 'nav.schedules',
        icon: 'pi pi-calendar',
        link: '/operations/schedules',
        roles: Can.review,
      },
      { label: 'nav.trips', icon: 'pi pi-ticket', link: '/operations/trips', roles: Can.review },
      {
        label: 'nav.transfers',
        icon: 'pi pi-send',
        link: '/operations/transfers',
        roles: Can.review,
      },
      { label: 'nav.pricing', icon: 'pi pi-percentage', link: '/pricing', roles: Can.admin },
    ],
  },
  {
    label: 'nav.sales',
    items: [
      { label: 'nav.bookings', icon: 'pi pi-book', link: '/bookings', roles: Can.admin },
      { label: 'nav.payments', icon: 'pi pi-credit-card', link: '/payments', roles: Can.admin },
      { label: 'nav.payouts', icon: 'pi pi-wallet', link: '/payouts', roles: Can.finance },
      {
        label: 'nav.paymentSettings',
        icon: 'pi pi-sliders-h',
        link: '/payment-settings',
        roles: Can.admin,
      },
    ],
  },
  {
    label: 'nav.marketing',
    items: [
      { label: 'nav.promoCodes', icon: 'pi pi-tag', link: '/promo-codes', roles: Can.admin },
      { label: 'nav.campaigns', icon: 'pi pi-megaphone', link: '/campaigns', roles: Can.admin },
      { label: 'nav.notifications', icon: 'pi pi-bell', link: '/notifications', roles: Can.admin },
    ],
  },
  {
    label: 'nav.administration',
    items: [
      { label: 'nav.users', icon: 'pi pi-users', link: '/users', roles: Can.review },
      { label: 'nav.auditLog', icon: 'pi pi-history', link: '/audit-log', roles: Can.superAdmin },
    ],
  },
];

/** Signed-in layout: side navigation filtered by role, language switch and sign-out. */
@Component({
  selector: 'pa-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    TranslatePipe,
    ButtonModule,
    SelectModule,
    FormsModule,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  protected readonly auth = inject(AuthService);
  protected readonly language = inject(LanguageService);
  protected readonly languages = Languages;

  protected readonly navigation = computed(() =>
    groups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => this.auth.hasAnyRole(item.roles)),
      }))
      .filter((group) => group.items.length > 0),
  );

  protected setLanguage(code: LanguageCode): void {
    this.language.use(code);
  }
}
