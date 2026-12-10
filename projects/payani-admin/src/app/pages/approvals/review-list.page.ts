import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Observable, map } from 'rxjs';
import { InputTextModule } from 'primeng/inputtext';
import { SelectButtonModule } from 'primeng/selectbutton';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { FleetApi, ReviewStatus } from '@payani/shared/api/fleet-api';
import { reviewStatusKey, reviewStatusSeverity } from '../../core/labels';
import { NotifyService } from '../../core/notify.service';

export type ReviewKind = 'owners' | 'vehicles' | 'drivers';

/** One row of the review queue, whatever is being reviewed. */
export interface ReviewRow {
  id: string;
  title: string;
  subtitle: string;
  owner?: string;
  status: ReviewStatus;
  createdAt: string;
  pendingDocuments: number;
}

interface Page {
  rows: ReviewRow[];
  total: number;
}

/** Owners, vehicles or drivers waiting for review (or in any other status), with search and paging. */
@Component({
  selector: 'pa-review-list',
  imports: [
    DatePipe,
    FormsModule,
    RouterLink,
    TranslatePipe,
    InputTextModule,
    SelectButtonModule,
    TableModule,
    TagModule,
  ],
  templateUrl: './review-list.page.html',
})
export class ReviewListPage {
  private readonly api = inject(FleetApi);
  private readonly notify = inject(NotifyService);

  /** Route parameter. */
  readonly kind = input.required<ReviewKind>();

  protected readonly statusOptions = [
    { label: 'enums.reviewStatus.PendingReview', value: ReviewStatus.PendingReview },
    { label: 'enums.reviewStatus.Approved', value: ReviewStatus.Approved },
    { label: 'enums.reviewStatus.Rejected', value: ReviewStatus.Rejected },
    { label: 'enums.reviewStatus.Suspended', value: ReviewStatus.Suspended },
    { label: 'common.all', value: null },
  ];
  protected status: ReviewStatus | null = ReviewStatus.PendingReview;
  protected search = '';
  protected readonly rows = signal<ReviewRow[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly pageSize = 20;
  protected readonly title = computed(() => `nav.${this.kind()}`);
  protected readonly statusKey = reviewStatusKey;
  protected readonly severity = reviewStatusSeverity;
  private lastPage = 1;

  constructor() {
    // The same page shows owners, vehicles and drivers: reload when the route changes.
    effect(() => {
      this.kind();
      untracked(() => this.reload());
    });
  }

  protected load(event?: TableLazyLoadEvent): void {
    if (event) {
      this.lastPage = Math.floor((event.first ?? 0) / (event.rows ?? this.pageSize)) + 1;
    }

    this.loading.set(true);
    this.fetch(this.lastPage).subscribe({
      next: (page) => {
        this.rows.set(page.rows);
        this.total.set(page.total);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.notify.error(error);
      },
    });
  }

  protected reload(): void {
    this.lastPage = 1;
    this.load();
  }

  private fetch(page: number): Observable<Page> {
    const status = this.status ?? undefined;
    const search = this.search.trim() || undefined;
    switch (this.kind()) {
      case 'vehicles':
        return this.api.getAdminVehicles(status, search, undefined, page, this.pageSize).pipe(
          map((result) => ({
            total: result.totalCount,
            rows: result.items.map((item) => ({
              id: item.id,
              title: item.registrationNumber,
              subtitle: `${item.make} ${item.model} · ${item.seatCount}`,
              owner: item.ownerName,
              status: item.status,
              createdAt: item.createdAt,
              pendingDocuments: item.pendingDocuments,
            })),
          })),
        );
      case 'drivers':
        return this.api.getAdminDrivers(status, search, undefined, page, this.pageSize).pipe(
          map((result) => ({
            total: result.totalCount,
            rows: result.items.map((item) => ({
              id: item.id,
              title: item.fullName,
              subtitle: item.phoneNumber,
              owner: item.ownerName,
              status: item.status,
              createdAt: item.createdAt,
              pendingDocuments: item.pendingDocuments,
            })),
          })),
        );
      default:
        return this.api.getAdminOwners(status, search, page, this.pageSize).pipe(
          map((result) => ({
            total: result.totalCount,
            rows: result.items.map((item) => ({
              id: item.id,
              title: item.businessName,
              subtitle: `${item.contactName} · ${item.phoneNumber} · ${item.city}`,
              status: item.status,
              createdAt: item.createdAt,
              pendingDocuments: item.pendingDocuments,
            })),
          })),
        );
    }
  }
}
