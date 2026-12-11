import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectorRef, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import {
  BookingApi,
  CreatePromoCodeRequest,
  DiscountType,
  PromoCodeResponse,
  PromoRedemptionResponse,
  TripType,
} from '@payani/shared/api/booking-api';
import { AuthService } from '../../core/auth.service';
import { enumOptions, optionalTripTypeKey } from '../../core/labels';
import { NotifyService } from '../../core/notify.service';
import { Can } from '../../core/roles';
import { OperationsLookups } from '../operations/operations-filters';

const SriLankaTimeZone = '+0530';

interface PromoForm {
  code: string;
  description: string;
  discountType: DiscountType;
  value: number | null;
  maxDiscount: number | null;
  minOrderAmount: number | null;
  validFrom: Date | null;
  validTo: Date | null;
  usageLimit: number | null;
  perUserLimit: number | null;
  tripType: TripType | null;
  routeId: string | null;
}

function emptyForm(): PromoForm {
  const from = new Date();
  const to = new Date(from);
  to.setDate(from.getDate() + 30);
  return {
    code: '',
    description: '',
    discountType: DiscountType.Percent,
    value: null,
    maxDiscount: null,
    minOrderAmount: null,
    validFrom: from,
    validTo: to,
    usageLimit: null,
    perUserLimit: 1,
    tripType: null,
    routeId: null,
  };
}

/** The create request for a filled form (the code is sent in capitals, as the Booking Service stores it). */
export function toCreateRequest(form: PromoForm): CreatePromoCodeRequest {
  return {
    code: form.code.trim().toUpperCase(),
    description: form.description.trim(),
    discountType: form.discountType,
    value: form.value ?? 0,
    maxDiscount: form.maxDiscount ?? undefined,
    minOrderAmount: form.minOrderAmount ?? undefined,
    validFrom: (form.validFrom ?? new Date()).toISOString(),
    validTo: (form.validTo ?? new Date()).toISOString(),
    usageLimit: form.usageLimit ?? undefined,
    perUserLimit: form.perUserLimit ?? 1,
    tripType: form.tripType ?? undefined,
    routeId: form.routeId ?? undefined,
  };
}

/** "10%" or "LKR 250" for the list. */
export function discountLabel(promo: Pick<PromoCodeResponse, 'discountType' | 'value'>): string {
  return promo.discountType === DiscountType.Percent ? `${promo.value}%` : `LKR ${promo.value}`;
}

/**
 * Promo codes: create, change the end date and limits, switch on and off, and see who used each code. Discounts
 * are funded by Payani, so the total given away is shown per code. Operations edit, every admin can read.
 */
@Component({
  selector: 'pa-promo-codes',
  imports: [
    DatePipe,
    DecimalPipe,
    FormsModule,
    TranslatePipe,
    ButtonModule,
    DatePickerModule,
    DialogModule,
    InputNumberModule,
    InputTextModule,
    SelectModule,
    TableModule,
    TagModule,
  ],
  providers: [OperationsLookups],
  templateUrl: './promo-codes.page.html',
})
export class PromoCodesPage {
  private readonly api = inject(BookingApi);
  private readonly notify = inject(NotifyService);
  private readonly changes = inject(ChangeDetectorRef);
  protected readonly lookups = inject(OperationsLookups);
  protected readonly canEdit = inject(AuthService).hasAnyRole(Can.operate);

  protected readonly timeZone = SriLankaTimeZone;
  protected readonly Percent = DiscountType.Percent;
  protected readonly tripTypeKey = optionalTripTypeKey;
  protected readonly discountLabel = discountLabel;
  protected readonly discountOptions = enumOptions(DiscountType, 'enums.discountType');
  protected readonly tripTypeOptions = enumOptions(TripType, 'enums.tripType');
  protected readonly activeOptions = [
    { label: 'common.active', value: true },
    { label: 'common.inactive', value: false },
  ];

  protected readonly promos = signal<PromoCodeResponse[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly redemptions = signal<PromoRedemptionResponse[] | null>(null);

  protected search = '';
  protected isActive: boolean | null = null;
  protected first = 0;
  protected rows = 25;

  protected editOpen = false;
  protected editing: PromoCodeResponse | null = null;
  protected form: PromoForm = emptyForm();
  protected redemptionsOpen = false;
  protected redemptionsOf: PromoCodeResponse | null = null;

  protected load(event?: TableLazyLoadEvent): void {
    if (event) {
      this.first = event.first ?? 0;
      this.rows = event.rows ?? this.rows;
    }

    this.loading.set(true);
    this.api
      .getAdminPromoCodes(
        this.search.trim() || undefined,
        this.isActive ?? undefined,
        Math.floor(this.first / this.rows) + 1,
        this.rows,
      )
      .subscribe({
        next: (result) => {
          this.promos.set(result.items);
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

  protected create(): void {
    this.editing = null;
    this.form = emptyForm();
    this.editOpen = true;
  }

  protected edit(promo: PromoCodeResponse): void {
    this.editing = promo;
    this.form = {
      code: promo.code,
      description: promo.description,
      discountType: promo.discountType,
      value: promo.value,
      maxDiscount: promo.maxDiscount ?? null,
      minOrderAmount: promo.minOrderAmount ?? null,
      validFrom: new Date(promo.validFrom),
      validTo: new Date(promo.validTo),
      usageLimit: promo.usageLimit ?? null,
      perUserLimit: promo.perUserLimit,
      tripType: promo.tripType ?? null,
      routeId: promo.routeId ?? null,
    };
    this.editOpen = true;
  }

  protected get formValid(): boolean {
    const form = this.form;
    const datesValid = !!form.validFrom && !!form.validTo && form.validTo > form.validFrom;
    if (this.editing) {
      return !!form.description.trim() && datesValid && !!form.perUserLimit;
    }

    return (
      /^[A-Za-z0-9_-]{1,30}$/.test(form.code.trim()) &&
      !!form.description.trim() &&
      !!form.value &&
      form.value > 0 &&
      (form.discountType !== DiscountType.Percent || form.value <= 100) &&
      datesValid &&
      !!form.perUserLimit
    );
  }

  protected save(): void {
    if (!this.formValid) {
      return;
    }

    this.saving.set(true);
    const request = this.editing
      ? this.api.putAdminPromoCodesByPromoId(this.editing.id, {
          description: this.form.description.trim(),
          validTo: (this.form.validTo ?? new Date()).toISOString(),
          maxDiscount: this.form.maxDiscount ?? undefined,
          usageLimit: this.form.usageLimit ?? undefined,
          perUserLimit: this.form.perUserLimit ?? 1,
        })
      : this.api.postAdminPromoCodes(toCreateRequest(this.form));
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.editOpen = false;
        this.changes.markForCheck();
        this.notify.success('common.saved');
        this.load();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.notify.error(error);
      },
    });
  }

  protected toggle(promo: PromoCodeResponse): void {
    const request = promo.isActive
      ? this.api.postAdminPromoCodesByPromoIdDeactivate(promo.id)
      : this.api.postAdminPromoCodesByPromoIdActivate(promo.id);
    request.subscribe({
      next: (updated) => {
        this.promos.update((list) => list.map((item) => (item.id === updated.id ? updated : item)));
        this.notify.success(updated.isActive ? 'promos.activated' : 'promos.deactivated');
      },
      error: (error: unknown) => this.notify.error(error),
    });
  }

  protected showRedemptions(promo: PromoCodeResponse): void {
    this.redemptionsOf = promo;
    this.redemptions.set(null);
    this.redemptionsOpen = true;
    this.api.getAdminPromoCodesByPromoIdRedemptions(promo.id).subscribe({
      next: (list) => this.redemptions.set(list),
      error: (error: unknown) => {
        this.redemptionsOpen = false;
        this.changes.markForCheck();
        this.notify.error(error);
      },
    });
  }

  protected routeName(routeId: string | undefined): string {
    return this.lookups.routes().find((route) => route.id === routeId)?.name ?? '';
  }
}
