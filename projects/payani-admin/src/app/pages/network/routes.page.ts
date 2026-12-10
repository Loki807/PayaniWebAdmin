import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { AdminRouteListItem, TripApi } from '@payani/shared/api/trip-api';
import { AuthService } from '../../core/auth.service';
import { NotifyService } from '../../core/notify.service';
import { Can } from '../../core/roles';

/** Bus and van routes with their active schedule counts. */
@Component({
  selector: 'pa-routes',
  imports: [
    FormsModule,
    RouterLink,
    TranslatePipe,
    ButtonModule,
    InputTextModule,
    TableModule,
    TagModule,
  ],
  templateUrl: './routes.page.html',
})
export class RoutesPage {
  private readonly api = inject(TripApi);
  private readonly notify = inject(NotifyService);
  protected readonly canOperate = inject(AuthService).hasAnyRole(Can.operate);

  protected readonly routes = signal<AdminRouteListItem[]>([]);
  protected readonly loading = signal(false);
  protected search = '';

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.api.getAdminRoutes(this.search.trim() || undefined).subscribe({
      next: (routes) => {
        this.routes.set(routes);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.notify.error(error);
      },
    });
  }

  protected toggleActive(route: AdminRouteListItem): void {
    const call = route.isActive
      ? this.api.postAdminRoutesByRouteIdDeactivate(route.id)
      : this.api.postAdminRoutesByRouteIdActivate(route.id);
    call.subscribe({
      next: () => this.load(),
      error: (error: unknown) => this.notify.error(error),
    });
  }

  protected hours(minutes: number): string {
    return `${Math.floor(minutes / 60)}h ${(minutes % 60).toString().padStart(2, '0')}m`;
  }
}
