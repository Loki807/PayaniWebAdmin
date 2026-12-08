import { ReviewStatus, DocumentStatus, DocumentType } from '../api/fleet-api';
import {
  TripStatus,
  TripType,
  DaysOfWeek,
  StopType,
  VehicleType,
  PriceAdjustmentType,
} from '../api/trip-api';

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
