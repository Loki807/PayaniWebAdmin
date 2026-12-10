import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import {
  AdminDriverDetail,
  AdminOwnerDetail,
  AdminVehicleDetail,
  FleetApi,
  OwnerType,
  ReviewStatus,
} from '@payani/shared/api/fleet-api';
import { AuthService } from '../../core/auth.service';
import { documentTypeKey, reviewStatusKey, reviewStatusSeverity } from '../../core/labels';
import { NotifyService } from '../../core/notify.service';
import { Can } from '../../core/roles';
import { DocumentTable } from '../../shared/document-table';
import { ReasonDialog } from '../../shared/reason-dialog';
import { ReviewKind } from './review-list.page';

type Detail =
  | { kind: 'owners'; data: AdminOwnerDetail }
  | { kind: 'vehicles'; data: AdminVehicleDetail }
  | { kind: 'drivers'; data: AdminDriverDetail };

/** One owner, vehicle or driver: details, documents, and approve / reject / suspend. */
@Component({
  selector: 'pa-review-detail',
  imports: [
    DatePipe,
    RouterLink,
    TranslatePipe,
    ButtonModule,
    TableModule,
    TagModule,
    DocumentTable,
    ReasonDialog,
  ],
  templateUrl: './review-detail.page.html',
})
export class ReviewDetailPage {
  private readonly api = inject(FleetApi);
  private readonly notify = inject(NotifyService);
  protected readonly canOperate = inject(AuthService).hasAnyRole(Can.operate);

  readonly kind = input.required<ReviewKind>();
  readonly id = input.required<string>();

  protected readonly detail = signal<Detail | null>(null);
  protected readonly busy = signal(false);
  protected rejectOpen = false;
  protected suspendOpen = false;
  protected readonly statusKey = reviewStatusKey;
  protected readonly severity = reviewStatusSeverity;
  protected readonly typeKey = documentTypeKey;
  protected readonly ownerTypes = OwnerType;
  protected readonly approved = ReviewStatus.Approved;

  protected readonly status = computed(() => {
    const detail = this.detail();
    if (!detail) {
      return null;
    }

    return detail.kind === 'owners'
      ? detail.data.owner.status
      : detail.kind === 'vehicles'
        ? detail.data.vehicle.status
        : detail.data.driver.status;
  });

  protected readonly missing = computed(() => {
    const detail = this.detail();
    if (!detail) {
      return [];
    }

    return detail.kind === 'owners'
      ? detail.data.owner.missingDocuments
      : detail.kind === 'vehicles'
        ? detail.data.vehicle.missingDocuments
        : detail.data.driver.missingDocuments;
  });

  constructor() {
    effect(() => {
      this.kind();
      this.id();
      untracked(() => this.load());
    });
  }

  protected load(): void {
    const id = this.id();
    switch (this.kind()) {
      case 'vehicles':
        this.api.getAdminVehiclesByVehicleId(id).subscribe({
          next: (data) => this.detail.set({ kind: 'vehicles', data }),
          error: (error: unknown) => this.notify.error(error),
        });
        break;
      case 'drivers':
        this.api.getAdminDriversByDriverId(id).subscribe({
          next: (data) => this.detail.set({ kind: 'drivers', data }),
          error: (error: unknown) => this.notify.error(error),
        });
        break;
      default:
        this.api.getAdminOwnersByOwnerId(id).subscribe({
          next: (data) => this.detail.set({ kind: 'owners', data }),
          error: (error: unknown) => this.notify.error(error),
        });
    }
  }

  protected approve(): void {
    const id = this.id();
    const call: Observable<unknown> =
      this.kind() === 'vehicles'
        ? this.api.postAdminVehiclesByVehicleIdApprove(id)
        : this.kind() === 'drivers'
          ? this.api.postAdminDriversByDriverIdApprove(id)
          : this.api.postAdminOwnersByOwnerIdApprove(id);
    this.run(call, 'review.approved');
  }

  protected reject(reason: string): void {
    const id = this.id();
    const call: Observable<unknown> =
      this.kind() === 'vehicles'
        ? this.api.postAdminVehiclesByVehicleIdReject(id, { reason })
        : this.kind() === 'drivers'
          ? this.api.postAdminDriversByDriverIdReject(id, { reason })
          : this.api.postAdminOwnersByOwnerIdReject(id, { reason });
    this.run(call, 'review.rejected');
  }

  protected suspend(reason: string): void {
    const id = this.id();
    const call: Observable<unknown> =
      this.kind() === 'vehicles'
        ? this.api.postAdminVehiclesByVehicleIdSuspend(id, { reason })
        : this.kind() === 'drivers'
          ? this.api.postAdminDriversByDriverIdSuspend(id, { reason })
          : this.api.postAdminOwnersByOwnerIdSuspend(id, { reason });
    this.run(call, 'review.suspended');
  }

  private run(call: Observable<unknown>, successKey: string): void {
    this.busy.set(true);
    call.subscribe({
      next: () => {
        this.busy.set(false);
        this.notify.success(successKey);
        this.load();
      },
      error: (error: unknown) => {
        this.busy.set(false);
        this.notify.error(error);
      },
    });
  }
}
