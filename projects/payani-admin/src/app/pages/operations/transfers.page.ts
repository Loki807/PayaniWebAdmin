import { DecimalPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import {
  AdminStopResponse,
  StopType,
  TransferRateResponse,
  TripApi,
} from '@payani/shared/api/trip-api';
import { AuthService } from '../../core/auth.service';
import { vehicleTypeKey } from '../../core/labels';
import { NotifyService } from '../../core/notify.service';
import { Can } from '../../core/roles';
import { OperationsLookups } from './operations-filters';

/** Fixed airport-transfer prices that owners set; admins can switch one off. */
@Component({
  selector: 'pa-transfers',
  imports: [
    DecimalPipe,
    FormsModule,
    TranslatePipe,
    ButtonModule,
    SelectModule,
    TableModule,
    TagModule,
  ],
  providers: [OperationsLookups],
  templateUrl: './transfers.page.html',
})
export class TransfersPage {
  private readonly api = inject(TripApi);
  private readonly notify = inject(NotifyService);
  protected readonly lookups = inject(OperationsLookups);
  protected readonly canOperate = inject(AuthService).hasAnyRole(Can.operate);
  protected readonly vehicleTypeKey = vehicleTypeKey;

  protected readonly airports = signal<AdminStopResponse[]>([]);
  protected readonly rates = signal<TransferRateResponse[]>([]);
  protected readonly loading = signal(false);
  protected airportId: string | null = null;
  protected ownerId: string | null = null;

  constructor() {
    this.api.getAdminStops(undefined, StopType.Airport).subscribe({
      next: (stops) => this.airports.set(stops),
      error: (error: unknown) => this.notify.error(error),
    });
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.api
      .getAdminTransferRates(this.airportId ?? undefined, this.ownerId ?? undefined)
      .subscribe({
        next: (rates) => {
          this.rates.set(rates);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.loading.set(false);
          this.notify.error(error);
        },
      });
  }

  protected toggle(rate: TransferRateResponse): void {
    const call = rate.isActive
      ? this.api.postAdminTransferRatesByRateIdDeactivate(rate.id)
      : this.api.postAdminTransferRatesByRateIdActivate(rate.id);
    call.subscribe({
      next: () => this.load(),
      error: (error: unknown) => this.notify.error(error),
    });
  }
}
