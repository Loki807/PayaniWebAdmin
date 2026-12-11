import { BookingStatus, PaymentMethod, PaymentState } from '@payani/shared/api/booking-api';
import { ReviewStatus, DocumentStatus, DocumentType } from '@payani/shared/api/fleet-api';
import { CampaignAudience, CampaignStatus } from '@payani/shared/api/notification-api';
import {
  LedgerEntryType,
  PaymentStatus,
  PayoutStatus,
  RefundStatus,
} from '@payani/shared/api/payment-api';
import {
  TripStatus,
  TripType,
  DaysOfWeek,
  StopType,
  VehicleType,
  PriceAdjustmentType,
} from '@payani/shared/api/trip-api';

/** Translation keys and tag colours for enum values. */
export const reviewStatusKey = (status: ReviewStatus) =>
  `enums.reviewStatus.${ReviewStatus[status]}`;

export const reviewStatusSeverity = (
  status: ReviewStatus,
): 'success' | 'warn' | 'danger' | 'secondary' =>
  (
    ({
      [ReviewStatus.Approved]: 'success',
      [ReviewStatus.PendingReview]: 'warn',
      [ReviewStatus.Rejected]: 'danger',
      [ReviewStatus.Suspended]: 'danger',
    }) as const
  )[status] ?? 'secondary';

export const documentStatusKey = (status: DocumentStatus) =>
  `enums.documentStatus.${DocumentStatus[status]}`;

export const documentTypeKey = (type: DocumentType) => `enums.documentType.${DocumentType[type]}`;

export const tripStatusKey = (status: TripStatus) => `enums.tripStatus.${TripStatus[status]}`;

export const tripStatusSeverity = (
  status: TripStatus,
): 'success' | 'info' | 'warn' | 'danger' | 'secondary' =>
  (
    ({
      [TripStatus.Scheduled]: 'info',
      [TripStatus.Boarding]: 'warn',
      [TripStatus.InProgress]: 'warn',
      [TripStatus.Completed]: 'success',
      [TripStatus.Cancelled]: 'danger',
    }) as const
  )[status] ?? 'secondary';

export const tripTypeKey = (type: TripType) => `enums.tripType.${TripType[type]}`;

export const stopTypeKey = (type: StopType) => `enums.stopType.${StopType[type]}`;

export const vehicleTypeKey = (type: VehicleType) => `enums.vehicleType.${VehicleType[type]}`;

export const adjustmentTypeKey = (type: PriceAdjustmentType) =>
  `enums.adjustmentType.${PriceAdjustmentType[type]}`;

/** Trip type key, or "all trip types" when a rule applies to every type. */
export const optionalTripTypeKey = (type: TripType | undefined | null) =>
  type ? tripTypeKey(type) : 'common.allTripTypes';

const singleDays = [
  DaysOfWeek.Monday,
  DaysOfWeek.Tuesday,
  DaysOfWeek.Wednesday,
  DaysOfWeek.Thursday,
  DaysOfWeek.Friday,
  DaysOfWeek.Saturday,
  DaysOfWeek.Sunday,
];

/** "Daily", "Weekdays", "Weekend" or the list of day keys. */
export function daysKeys(days: DaysOfWeek): string[] {
  if (days === DaysOfWeek.Daily || days === DaysOfWeek.Weekdays || days === DaysOfWeek.Weekend) {
    return [`enums.days.${DaysOfWeek[days]}`];
  }

  return singleDays
    .filter((day) => (days & day) === day)
    .map((day) => `enums.days.${DaysOfWeek[day]}`);
}

type Severity = 'success' | 'info' | 'warn' | 'danger' | 'secondary';

export const bookingStatusKey = (status: BookingStatus) =>
  `enums.bookingStatus.${BookingStatus[status]}`;

export const bookingStatusSeverity = (status: BookingStatus): Severity =>
  (
    ({
      [BookingStatus.Pending]: 'warn',
      [BookingStatus.Confirmed]: 'success',
      [BookingStatus.Cancelled]: 'danger',
      [BookingStatus.Expired]: 'secondary',
      [BookingStatus.Completed]: 'info',
    }) as const
  )[status] ?? 'secondary';

export const paymentStateKey = (state: PaymentState) => `enums.paymentState.${PaymentState[state]}`;

export const paymentStateSeverity = (state: PaymentState): Severity =>
  (
    ({
      [PaymentState.Unpaid]: 'secondary',
      [PaymentState.Paid]: 'success',
      [PaymentState.CashDue]: 'warn',
      [PaymentState.CashCollected]: 'success',
      [PaymentState.Refunded]: 'info',
      [PaymentState.PartiallyRefunded]: 'info',
    }) as const
  )[state] ?? 'secondary';

export const paymentMethodKey = (method: PaymentMethod) =>
  `enums.paymentMethod.${PaymentMethod[method]}`;

export const paymentStatusKey = (status: PaymentStatus) =>
  `enums.paymentStatus.${PaymentStatus[status]}`;

export const paymentStatusSeverity = (status: PaymentStatus): Severity =>
  (
    ({
      [PaymentStatus.Initiated]: 'secondary',
      [PaymentStatus.Succeeded]: 'success',
      [PaymentStatus.Failed]: 'danger',
      [PaymentStatus.Cancelled]: 'secondary',
      [PaymentStatus.ChargedBack]: 'danger',
      [PaymentStatus.PartiallyRefunded]: 'info',
      [PaymentStatus.Refunded]: 'info',
    }) as const
  )[status] ?? 'secondary';

export const refundStatusKey = (status: RefundStatus) =>
  `enums.refundStatus.${RefundStatus[status]}`;

export const refundStatusSeverity = (status: RefundStatus): Severity =>
  (
    ({
      [RefundStatus.Requested]: 'warn',
      [RefundStatus.Processing]: 'warn',
      [RefundStatus.Succeeded]: 'success',
      [RefundStatus.Failed]: 'danger',
    }) as const
  )[status] ?? 'secondary';

export const ledgerTypeKey = (type: LedgerEntryType) => `enums.ledgerType.${LedgerEntryType[type]}`;

export const payoutStatusKey = (status: PayoutStatus) =>
  `enums.payoutStatus.${PayoutStatus[status]}`;

export const payoutStatusSeverity = (status: PayoutStatus): Severity =>
  (
    ({
      [PayoutStatus.Draft]: 'secondary',
      [PayoutStatus.Approved]: 'info',
      [PayoutStatus.Paid]: 'success',
      [PayoutStatus.Failed]: 'danger',
      [PayoutStatus.Cancelled]: 'secondary',
    }) as const
  )[status] ?? 'secondary';

export const campaignStatusKey = (status: CampaignStatus) =>
  `enums.campaignStatus.${CampaignStatus[status]}`;

export const campaignStatusSeverity = (status: CampaignStatus): Severity =>
  (
    ({
      [CampaignStatus.Draft]: 'secondary',
      [CampaignStatus.Scheduled]: 'info',
      [CampaignStatus.Sending]: 'warn',
      [CampaignStatus.Sent]: 'success',
      [CampaignStatus.Cancelled]: 'secondary',
    }) as const
  )[status] ?? 'secondary';

export const campaignAudienceKey = (audience: CampaignAudience) =>
  `enums.campaignAudience.${CampaignAudience[audience]}`;

/** Options for a select bound to a numeric enum (labels are translation keys). */
export function enumOptions<T extends Record<string, string | number>>(
  enumObject: T,
  prefix: string,
  only?: number[],
) {
  return Object.entries(enumObject)
    .filter(([, value]) => typeof value === 'number' && (!only || only.includes(value)))
    .map(([name, value]) => ({ label: `${prefix}.${name}`, value: value as number }));
}

/** Sri Lanka local date (yyyy-MM-dd) for a Date picked in the browser. */
export function toIsoDate(date: Date): string {
  const pad = (value: number) => value.toString().padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
