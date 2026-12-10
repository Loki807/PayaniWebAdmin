import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import {
  AdminPickupPointResponse,
  AdminStopResponse,
  StopType,
  TripApi,
} from '@payani/shared/api/trip-api';
import { AuthService } from '../../core/auth.service';
import { enumOptions, stopTypeKey } from '../../core/labels';
import { NotifyService } from '../../core/notify.service';
import { Can } from '../../core/roles';

interface StopForm {
  id: string | null;
  code: string;
  nameEn: string;
  nameTa: string;
  nameSi: string;
  district: string;
  stopType: StopType;
  latitude: number | null;
  longitude: number | null;
  airportCode: string;
}

interface PickupForm {
  stopId: string;
  id: string | null;
  nameEn: string;
  nameTa: string;
  nameSi: string;
  landmark: string;
  latitude: number | null;
  longitude: number | null;
  isActive: boolean;
}

/** Towns, bus stands and airports with names in English, Tamil and Sinhala, and their pickup points. */
@Component({
  selector: 'pa-stops',
  imports: [
    FormsModule,
    TranslatePipe,
    ButtonModule,
    DialogModule,
    InputNumberModule,
    InputTextModule,
    SelectModule,
    TableModule,
    TagModule,
    ToggleSwitchModule,
  ],
  templateUrl: './stops.page.html',
})
export class StopsPage {
  private readonly api = inject(TripApi);
  private readonly notify = inject(NotifyService);
  protected readonly canOperate = inject(AuthService).hasAnyRole(Can.operate);
  protected readonly typeKey = stopTypeKey;
  protected readonly typeOptions = enumOptions(StopType, 'enums.stopType');

  protected readonly stops = signal<AdminStopResponse[]>([]);
  protected readonly loading = signal(false);
  protected search = '';
  protected stopForm: StopForm | null = null;
  protected pickupForm: PickupForm | null = null;
  protected stopDialog = false;
  protected pickupDialog = false;

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.api.getAdminStops(this.search.trim() || undefined).subscribe({
      next: (stops) => {
        this.stops.set(stops);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.notify.error(error);
      },
    });
  }

  protected newStop(): void {
    this.stopForm = {
      id: null,
      code: '',
      nameEn: '',
      nameTa: '',
      nameSi: '',
      district: '',
      stopType: StopType.City,
      latitude: null,
      longitude: null,
      airportCode: '',
    };
    this.stopDialog = true;
  }

  protected editStop(stop: AdminStopResponse): void {
    this.stopForm = {
      id: stop.id,
      code: stop.code,
      nameEn: stop.nameEn,
      nameTa: stop.nameTa,
      nameSi: stop.nameSi,
      district: stop.district,
      stopType: stop.stopType,
      latitude: stop.latitude,
      longitude: stop.longitude,
      airportCode: stop.airportCode ?? '',
    };
    this.stopDialog = true;
  }

  protected saveStop(): void {
    const form = this.stopForm;
    if (!form || form.latitude === null || form.longitude === null) {
      return;
    }

    const name = { en: form.nameEn, ta: form.nameTa, si: form.nameSi };
    const airportCode = form.stopType === StopType.Airport ? form.airportCode : undefined;
    const call = form.id
      ? this.api.putAdminStopsByStopId(form.id, {
          name,
          district: form.district,
          stopType: form.stopType,
          latitude: form.latitude,
          longitude: form.longitude,
          airportCode,
        })
      : this.api.postAdminStops({
          code: form.code,
          name,
          district: form.district,
          stopType: form.stopType,
          latitude: form.latitude,
          longitude: form.longitude,
          airportCode,
        });
    call.subscribe({
      next: () => {
        this.stopDialog = false;
        this.notify.success('common.saved');
        this.load();
      },
      error: (error: unknown) => this.notify.error(error),
    });
  }

  protected toggleActive(stop: AdminStopResponse): void {
    const call = stop.isActive
      ? this.api.postAdminStopsByStopIdDeactivate(stop.id)
      : this.api.postAdminStopsByStopIdActivate(stop.id);
    call.subscribe({
      next: () => this.load(),
      error: (error: unknown) => this.notify.error(error),
    });
  }

  protected newPickup(stop: AdminStopResponse): void {
    this.pickupForm = {
      stopId: stop.id,
      id: null,
      nameEn: '',
      nameTa: '',
      nameSi: '',
      landmark: '',
      latitude: stop.latitude,
      longitude: stop.longitude,
      isActive: true,
    };
    this.pickupDialog = true;
  }

  protected editPickup(stop: AdminStopResponse, point: AdminPickupPointResponse): void {
    this.pickupForm = {
      stopId: stop.id,
      id: point.id,
      nameEn: point.nameEn,
      nameTa: point.nameTa,
      nameSi: point.nameSi,
      landmark: point.landmark ?? '',
      latitude: point.latitude,
      longitude: point.longitude,
      isActive: point.isActive,
    };
    this.pickupDialog = true;
  }

  protected savePickup(): void {
    const form = this.pickupForm;
    if (!form || form.latitude === null || form.longitude === null) {
      return;
    }

    const body = {
      name: { en: form.nameEn, ta: form.nameTa, si: form.nameSi },
      landmark: form.landmark || undefined,
      latitude: form.latitude,
      longitude: form.longitude,
      isActive: form.isActive,
    };
    const call = form.id
      ? this.api.putAdminStopsByStopIdPickupPointsByPickupPointId(form.stopId, form.id, body)
      : this.api.postAdminStopsByStopIdPickupPoints(form.stopId, body);
    call.subscribe({
      next: () => {
        this.pickupDialog = false;
        this.notify.success('common.saved');
        this.load();
      },
      error: (error: unknown) => this.notify.error(error),
    });
  }
}
