import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import {
  CommissionRateResponse,
  PaymentApi,
  PaymentSettingsResponse,
  TripType,
} from '@payani/shared/api/payment-api';
import { AuthService } from '../../core/auth.service';
import { enumOptions, optionalTripTypeKey, toIsoDate } from '../../core/labels';
import { NotifyService } from '../../core/notify.service';
import { Can } from '../../core/roles';
import { OperationsLookups } from '../operations/operations-filters';

interface RateForm {
  percent: number | null;
  effectiveFrom: Date;
  tripType: TripType | null;
  ownerId: string | null;
  notes: string;
}

/**
 * Which payment methods customers can use (cash to the driver, PayHere), the cash limit, and the commission
 * Payani takes from operators. Finance and super admins change them; other admins can read them.
 */
@Component({
  selector: 'pa-payment-settings',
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
    ToggleSwitchModule,
  ],
  providers: [OperationsLookups],
  templateUrl: './payment-settings.page.html',
})
export class PaymentSettingsPage implements OnInit {
  private readonly api = inject(PaymentApi);
  private readonly notify = inject(NotifyService);
  protected readonly lookups = inject(OperationsLookups);
  protected readonly canEdit = inject(AuthService).hasAnyRole(Can.finance);
  protected readonly tripTypeKey = optionalTripTypeKey;
  protected readonly tripTypeOptions = enumOptions(TripType, 'enums.tripType');

  protected readonly settings = signal<PaymentSettingsResponse | null>(null);
  protected readonly rates = signal<CommissionRateResponse[]>([]);
  protected readonly saving = signal(false);

  protected cashEnabled = true;
  protected payHereEnabled = true;
  protected cashLimit = 25000;

  protected rateOpen = false;
  protected rate: RateForm = this.emptyRate();
  protected endOpen = false;
  protected endTarget: CommissionRateResponse | null = null;
  protected endDay = new Date();

  ngOnInit(): void {
    this.api.getAdminSettings().subscribe({
      next: (settings) => this.show(settings),
      error: (error: unknown) => this.notify.error(error),
    });
    this.loadRates();
  }

  protected save(): void {
    this.saving.set(true);
    this.api
      .putAdminSettings({
        cashEnabled: this.cashEnabled,
        payHereEnabled: this.payHereEnabled,
        cashLimitPerBooking: this.cashLimit,
      })
      .subscribe({
        next: (settings) => {
          this.saving.set(false);
          this.show(settings);
          this.notify.success('paymentSettings.saved');
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.notify.error(error);
        },
      });
  }

  protected operatorName(ownerId: string | undefined): string {
    if (!ownerId) {
      return '';
    }

    return (
      this.lookups.operators().find((operator) => operator.ownerId === ownerId)?.businessName ??
      ownerId
    );
  }

  protected openRate(): void {
    this.rate = this.emptyRate();
    this.rateOpen = true;
  }

  protected addRate(): void {
    if (this.rate.percent === null) {
      return;
    }

    this.saving.set(true);
    this.api
      .postAdminCommissionRates({
        percent: this.rate.percent,
        effectiveFrom: toIsoDate(this.rate.effectiveFrom),
        tripType: this.rate.tripType ?? undefined,
        ownerId: this.rate.ownerId ?? undefined,
        notes: this.rate.notes.trim() || undefined,
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.rateOpen = false;
          this.notify.success('paymentSettings.rateAdded');
          this.loadRates();
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.notify.error(error);
        },
      });
  }

  protected askEnd(rate: CommissionRateResponse): void {
    this.endTarget = rate;
    this.endDay = new Date();
    this.endOpen = true;
  }

  protected endRate(): void {
    const rate = this.endTarget;
    if (!rate) {
      return;
    }

    this.api
      .postAdminCommissionRatesByRateIdEnd(rate.id, { lastDay: toIsoDate(this.endDay) })
      .subscribe({
        next: () => {
          this.endOpen = false;
          this.notify.success('paymentSettings.rateEnded');
          this.loadRates();
        },
        error: (error: unknown) => this.notify.error(error),
      });
  }

  private loadRates(): void {
    this.api.getAdminCommissionRates().subscribe({
      next: (rates) => this.rates.set(rates),
      error: (error: unknown) => this.notify.error(error),
    });
  }

  private show(settings: PaymentSettingsResponse): void {
    this.settings.set(settings);
    this.cashEnabled = settings.cashEnabled;
    this.payHereEnabled = settings.payHereEnabled;
    this.cashLimit = settings.cashLimitPerBooking;
  }

  private emptyRate(): RateForm {
    return { percent: 10, effectiveFrom: new Date(), tripType: null, ownerId: null, notes: '' };
  }
}
