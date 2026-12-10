import { DecimalPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TabsModule } from 'primeng/tabs';
import { TagModule } from 'primeng/tag';
import {
  AdminRouteListItem,
  BookingFeeResponse,
  CancellationPolicyResponse,
  DaysOfWeek,
  PolicyRuleRequest,
  PriceAdjustmentType,
  PricingRuleResponse,
  TripApi,
  TripType,
} from '@payani/shared/api/trip-api';
import { AuthService } from '../../core/auth.service';
import {
  adjustmentTypeKey,
  daysKeys,
  enumOptions,
  optionalTripTypeKey,
  toIsoDate,
} from '../../core/labels';
import { NotifyService } from '../../core/notify.service';
import { Can } from '../../core/roles';

const singleDays = [
  DaysOfWeek.Monday,
  DaysOfWeek.Tuesday,
  DaysOfWeek.Wednesday,
  DaysOfWeek.Thursday,
  DaysOfWeek.Friday,
  DaysOfWeek.Saturday,
  DaysOfWeek.Sunday,
];

interface RuleForm {
  name: string;
  adjustmentType: PriceAdjustmentType;
  value: number;
  dates: Date[];
  priority: number;
  routeId: string | null;
  tripType: TripType | null;
  days: DaysOfWeek[];
}

interface PolicyForm {
  name: string;
  tripType: TripType | null;
  isDefault: boolean;
  rules: PolicyRuleRequest[];
}

/** Season and route price rules, the booking fee per seat, and refund policies. Finance and SuperAdmin can change them. */
@Component({
  selector: 'pa-pricing',
  imports: [
    DecimalPipe,
    FormsModule,
    TranslatePipe,
    ButtonModule,
    CheckboxModule,
    DatePickerModule,
    DialogModule,
    InputNumberModule,
    InputTextModule,
    MultiSelectModule,
    SelectModule,
    TableModule,
    TabsModule,
    TagModule,
  ],
  templateUrl: './pricing.page.html',
})
export class PricingPage {
  private readonly api = inject(TripApi);
  private readonly notify = inject(NotifyService);
  private readonly confirm = inject(ConfirmationService);
  private readonly translate = inject(TranslateService);
  protected readonly canPrice = inject(AuthService).hasAnyRole(Can.price);
  protected readonly daysKeys = daysKeys;
  protected readonly adjustmentTypeKey = adjustmentTypeKey;
  protected readonly tripTypeLabel = optionalTripTypeKey;
  protected readonly PriceAdjustmentType = PriceAdjustmentType;
  protected readonly tripTypeOptions = enumOptions(TripType, 'enums.tripType');
  protected readonly adjustmentOptions = enumOptions(PriceAdjustmentType, 'enums.adjustmentType');
  protected readonly dayOptions = singleDays.map((day) => ({
    label: `enums.days.${DaysOfWeek[day]}`,
    value: day,
  }));

  protected readonly rules = signal<PricingRuleResponse[]>([]);
  protected readonly fees = signal<BookingFeeResponse[]>([]);
  protected readonly policies = signal<CancellationPolicyResponse[]>([]);
  protected readonly routes = signal<AdminRouteListItem[]>([]);
  protected showInactive = false;

  protected ruleForm: RuleForm | null = null;
  protected ruleDialog = false;
  protected feeForm: { tripType: TripType | null; feePerSeat: number; effectiveFrom: Date } | null =
    null;
  protected feeDialog = false;
  protected policyForm: PolicyForm | null = null;
  protected policyDialog = false;

  constructor() {
    this.loadRules();
    this.loadFees();
    this.loadPolicies();
    this.api.getAdminRoutes().subscribe({
      next: (routes) => this.routes.set(routes),
      error: (error: unknown) => this.notify.error(error),
    });
  }

  protected loadRules(): void {
    this.api.getAdminPricingRules(this.showInactive ? undefined : true).subscribe({
      next: (rules) => this.rules.set(rules),
      error: (error: unknown) => this.notify.error(error),
    });
  }

  protected loadFees(): void {
    this.api.getAdminBookingFees().subscribe({
      next: (fees) => this.fees.set(fees),
      error: (error: unknown) => this.notify.error(error),
    });
  }

  protected loadPolicies(): void {
    this.api.getAdminCancellationPolicies().subscribe({
      next: (policies) => this.policies.set(policies),
      error: (error: unknown) => this.notify.error(error),
    });
  }

  protected newRule(): void {
    const today = new Date();
    const end = new Date(today);
    end.setMonth(end.getMonth() + 1);
    this.ruleForm = {
      name: '',
      adjustmentType: PriceAdjustmentType.Percent,
      value: 10,
      dates: [today, end],
      priority: 100,
      routeId: null,
      tripType: null,
      days: [...singleDays],
    };
    this.ruleDialog = true;
  }

  protected saveRule(): void {
    const form = this.ruleForm;
    if (!form || form.dates.length !== 2 || !form.dates[1] || form.days.length === 0) {
      return;
    }

    this.api
      .postAdminPricingRules({
        name: form.name,
        adjustmentType: form.adjustmentType,
        value: form.value,
        validFrom: toIsoDate(form.dates[0]),
        validTo: toIsoDate(form.dates[1]),
        priority: form.priority,
        routeId: form.routeId ?? undefined,
        tripType: form.tripType ?? undefined,
        days: form.days.reduce((all, day) => all | day, DaysOfWeek.None),
      })
      .subscribe({
        next: () => {
          this.ruleDialog = false;
          this.notify.success('common.saved');
          this.loadRules();
        },
        error: (error: unknown) => this.notify.error(error),
      });
  }

  protected deactivateRule(rule: PricingRuleResponse): void {
    this.confirm.confirm({
      header: this.translate.instant('pricing.deactivateRule'),
      message: this.translate.instant('pricing.deactivateRuleConfirm', { name: rule.name }),
      acceptButtonProps: { label: this.translate.instant('common.deactivate'), severity: 'danger' },
      rejectButtonProps: {
        label: this.translate.instant('common.cancel'),
        severity: 'secondary',
        text: true,
      },
      accept: () =>
        this.api.postAdminPricingRulesByRuleIdDeactivate(rule.id).subscribe({
          next: () => this.loadRules(),
          error: (error: unknown) => this.notify.error(error),
        }),
    });
  }

  protected newFee(): void {
    this.feeForm = { tripType: null, feePerSeat: 50, effectiveFrom: new Date() };
    this.feeDialog = true;
  }

  protected saveFee(): void {
    const form = this.feeForm;
    if (!form) {
      return;
    }

    this.api
      .postAdminBookingFees({
        tripType: form.tripType ?? undefined,
        feePerSeat: form.feePerSeat,
        effectiveFrom: toIsoDate(form.effectiveFrom),
      })
      .subscribe({
        next: () => {
          this.feeDialog = false;
          this.notify.success('common.saved');
          this.loadFees();
        },
        error: (error: unknown) => this.notify.error(error),
      });
  }

  protected newPolicy(): void {
    this.policyForm = {
      name: '',
      tripType: null,
      isDefault: false,
      rules: [
        { minHoursBeforeDeparture: 24, refundPercent: 90 },
        { minHoursBeforeDeparture: 6, refundPercent: 50 },
        { minHoursBeforeDeparture: 0, refundPercent: 0 },
      ],
    };
    this.policyDialog = true;
  }

  protected addPolicyRule(): void {
    this.policyForm?.rules.push({ minHoursBeforeDeparture: 0, refundPercent: 0 });
  }

  protected removePolicyRule(index: number): void {
    this.policyForm?.rules.splice(index, 1);
  }

  protected savePolicy(): void {
    const form = this.policyForm;
    if (!form) {
      return;
    }

    const rules = [...form.rules].sort(
      (a, b) => b.minHoursBeforeDeparture - a.minHoursBeforeDeparture,
    );
    this.api
      .postAdminCancellationPolicies({
        name: form.name,
        tripType: form.tripType ?? undefined,
        isDefault: form.isDefault,
        rules,
      })
      .subscribe({
        next: () => {
          this.policyDialog = false;
          this.notify.success('common.saved');
          this.loadPolicies();
        },
        error: (error: unknown) => this.notify.error(error),
      });
  }

  protected makeDefault(policy: CancellationPolicyResponse): void {
    this.api.postAdminCancellationPoliciesByPolicyIdMakeDefault(policy.id).subscribe({
      next: () => {
        this.notify.success('common.saved');
        this.loadPolicies();
      },
      error: (error: unknown) => this.notify.error(error),
    });
  }
}
