import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ScheduleResponse, TripApi } from '@payani/shared/api/trip-api';
import { AuthService } from '../../core/auth.service';
import { daysKeys, tripTypeKey } from '../../core/labels';
import { NotifyService } from '../../core/notify.service';
import { Can } from '../../core/roles';
import { OperationsLookups } from './operations-filters';

/** Every owner's timetables. Owners create schedules in their app; admins can stop one. */
@Component({
  selector: 'pa-schedules',
  imports: [
    DecimalPipe,
    FormsModule,
    RouterLink,
    TranslatePipe,
    ButtonModule,
    SelectModule,
    TableModule,
    TagModule,
  ],
  providers: [OperationsLookups],
  templateUrl: './schedules.page.html',
})
export class SchedulesPage {
  private readonly api = inject(TripApi);
  private readonly notify = inject(NotifyService);
  private readonly confirm = inject(ConfirmationService);
  private readonly translate = inject(TranslateService);
  protected readonly lookups = inject(OperationsLookups);
  protected readonly canOperate = inject(AuthService).hasAnyRole(Can.operate);
  protected readonly tripTypeKey = tripTypeKey;
  protected readonly daysKeys = daysKeys;
  protected readonly activeOptions = [
    { label: 'common.active', value: true },
    { label: 'common.inactive', value: false },
  ];

  protected readonly schedules = signal<ScheduleResponse[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected ownerId: string | null = null;
  protected routeId: string | null = null;
  protected isActive: boolean | null = true;
  protected first = 0;
  protected pageSize = 25;

  protected load(event?: TableLazyLoadEvent): void {
    if (event) {
      this.first = event.first ?? 0;
      this.pageSize = event.rows ?? this.pageSize;
    }

    this.loading.set(true);
    const page = Math.floor(this.first / this.pageSize) + 1;
    this.api
      .getAdminSchedules(
        this.ownerId ?? undefined,
        this.routeId ?? undefined,
        this.isActive ?? undefined,
        page,
        this.pageSize,
      )
      .subscribe({
        next: (result) => {
          this.schedules.set(result.items);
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
    this.first = 0;
    this.load();
  }

  protected deactivate(schedule: ScheduleResponse): void {
    this.confirm.confirm({
      header: this.translate.instant('schedules.deactivate'),
      message: this.translate.instant('schedules.deactivateConfirm', {
        route: schedule.routeName,
        time: schedule.departureTimeLocal.slice(0, 5),
      }),
      acceptButtonProps: { label: this.translate.instant('common.deactivate'), severity: 'danger' },
      rejectButtonProps: {
        label: this.translate.instant('common.cancel'),
        severity: 'secondary',
        text: true,
      },
      accept: () =>
        this.api.postAdminSchedulesByScheduleIdDeactivate(schedule.id).subscribe({
          next: () => {
            this.notify.success('schedules.deactivated');
            this.load();
          },
          error: (error: unknown) => this.notify.error(error),
        }),
    });
  }
}
