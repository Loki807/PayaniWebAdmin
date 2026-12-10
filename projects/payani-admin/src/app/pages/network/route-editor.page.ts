import { ChangeDetectorRef, Component, OnInit, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import {
  AdminStopResponse,
  RouteDetail,
  RouteStopRequest,
  TripApi,
} from '@payani/shared/api/trip-api';
import { AuthService } from '../../core/auth.service';
import { NotifyService } from '../../core/notify.service';
import { Can } from '../../core/roles';

interface StopRow extends RouteStopRequest {
  key: number;
}

/**
 * Creates a route or edits one. The first and last stop rows are the route's ends;
 * times and distances are counted from the first stop.
 */
@Component({
  selector: 'pa-route-editor',
  imports: [
    FormsModule,
    RouterLink,
    TranslatePipe,
    ButtonModule,
    CheckboxModule,
    InputNumberModule,
    InputTextModule,
    SelectModule,
    TableModule,
  ],
  templateUrl: './route-editor.page.html',
})
export class RouteEditorPage implements OnInit {
  private readonly api = inject(TripApi);
  private readonly router = inject(Router);
  private readonly notify = inject(NotifyService);
  /** The form fields are plain properties; show() fills them from an HTTP callback, so mark the view. */
  private readonly changes = inject(ChangeDetectorRef);
  protected readonly canOperate = inject(AuthService).hasAnyRole(Can.operate);

  /** Route id from the URL; undefined on /network/routes/new. */
  readonly id = input<string>();

  protected readonly allStops = signal<AdminStopResponse[]>([]);
  protected readonly route = signal<RouteDetail | null>(null);
  protected readonly saving = signal(false);

  protected code = '';
  protected slug = '';
  protected name = '';
  protected distanceKm = 0;
  protected durationMinutes = 0;
  protected rows: StopRow[] = [];
  private nextKey = 1;

  constructor() {
    this.api.getAdminStops(undefined, undefined, true).subscribe({
      next: (stops) => this.allStops.set(stops),
      error: (error: unknown) => this.notify.error(error),
    });
  }

  ngOnInit(): void {
    const id = this.id();
    if (!id) {
      this.rows = [this.row(), this.row()];
      return;
    }

    this.api.getAdminRoutesByRouteId(id).subscribe({
      next: (detail) => this.show(detail),
      error: (error: unknown) => this.notify.error(error),
    });
  }

  protected get isNew(): boolean {
    return !this.id();
  }

  protected stopLabel(stop: AdminStopResponse): string {
    return `${stop.nameEn} (${stop.code})`;
  }

  protected addRow(index: number): void {
    this.rows.splice(index, 0, this.row());
  }

  protected removeRow(index: number): void {
    if (this.rows.length > 2) {
      this.rows.splice(index, 1);
    }
  }

  protected move(index: number, offset: number): void {
    const target = index + offset;
    if (target < 0 || target >= this.rows.length) {
      return;
    }

    [this.rows[index], this.rows[target]] = [this.rows[target], this.rows[index]];
  }

  protected save(): void {
    const stops: RouteStopRequest[] = this.rows.map(({ key: _key, ...stop }) => stop);
    this.saving.set(true);
    const done = {
      next: (detail: RouteDetail) => {
        this.saving.set(false);
        this.notify.success('common.saved');
        if (this.isNew) {
          void this.router.navigate(['/network/routes', detail.route.id]);
        } else {
          this.show(detail);
        }
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.notify.error(error);
      },
    };

    const id = this.id();
    if (!id) {
      this.api
        .postAdminRoutes({
          code: this.code,
          slug: this.slug.trim() || undefined,
          name: this.name,
          fromStopId: stops[0].stopId,
          toStopId: stops[stops.length - 1].stopId,
          distanceKm: this.distanceKm,
          estimatedDurationMinutes: this.durationMinutes,
          stops,
        })
        .subscribe(done);
      return;
    }

    this.api
      .putAdminRoutesByRouteId(id, {
        name: this.name,
        distanceKm: this.distanceKm,
        estimatedDurationMinutes: this.durationMinutes,
      })
      .subscribe({
        next: () => this.api.putAdminRoutesByRouteIdStops(id, { stops }).subscribe(done),
        error: done.error,
      });
  }

  private show(detail: RouteDetail): void {
    this.route.set(detail);
    this.code = detail.route.code;
    this.slug = detail.route.slug;
    this.name = detail.route.name;
    this.distanceKm = detail.route.distanceKm;
    this.durationMinutes = detail.route.estimatedDurationMinutes;
    this.rows = detail.stops.map((stop) => ({
      key: this.nextKey++,
      stopId: stop.stop.id,
      minutesFromStart: stop.minutesFromStart,
      distanceFromStartKm: stop.distanceFromStartKm,
      allowsPickup: stop.allowsPickup,
      allowsDrop: stop.allowsDrop,
    }));
    this.changes.markForCheck();
  }

  private row(): StopRow {
    return {
      key: this.nextKey++,
      stopId: '',
      minutesFromStart: 0,
      distanceFromStartKm: 0,
      allowsPickup: true,
      allowsDrop: true,
    };
  }
}
