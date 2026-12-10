import { BookingStatus, HireRequestStatus } from '@payani/shared/api/booking-api';

/**
 * Translation keys for the API's enums. Booking and Trip Service each generate their own TripType and VehicleType
 * enums with the same numbers, so these lookups take the number and work for both.
 */
const tripTypeKeys: Record<number, string> = {
  1: 'tripType.bus',
  2: 'tripType.sharedVan',
  3: 'tripType.privateHire',
  4: 'tripType.airport',
};

const vehicleTypeKeys: Record<number, string> = {
  1: 'vehicle.bus',
  2: 'vehicle.van',
  3: 'vehicle.car',
};

const bookingStatusKeys: Record<BookingStatus, string> = {
  [BookingStatus.Pending]: 'status.pending',
  [BookingStatus.Confirmed]: 'status.confirmed',
  [BookingStatus.Cancelled]: 'status.cancelled',
  [BookingStatus.Expired]: 'status.expired',
  [BookingStatus.Completed]: 'status.completed',
};

/** PaymentState in Booking Service. */
const paymentStateKeys: Record<number, string> = {
  1: 'payment.unpaid',
  2: 'payment.paid',
  3: 'payment.cashDue',
  4: 'payment.cashCollected',
  5: 'payment.refunded',
  6: 'payment.partlyRefunded',
};

/** PaymentMethod in Booking and Payment Service: 1 PayHere, 2 cash to the driver. */
const paymentMethodKeys: Record<number, string> = {
  1: 'payment.methodCard',
  2: 'payment.methodCash',
};

/** PassengerGender (Booking) and Gender (Identity) share the numbers 0 unspecified, 1 female, 2 male. */
const genderKeys: Record<number, string> = {
  0: 'gender.unspecified',
  1: 'gender.female',
  2: 'gender.male',
};

const hireStatusKeys: Record<HireRequestStatus, string> = {
  [HireRequestStatus.Open]: 'hire.status.open',
  [HireRequestStatus.Quoted]: 'hire.status.quoted',
  [HireRequestStatus.Accepted]: 'hire.status.accepted',
  [HireRequestStatus.Cancelled]: 'hire.status.cancelled',
  [HireRequestStatus.Expired]: 'hire.status.expired',
};

export type Tone = 'success' | 'warning' | 'danger' | 'neutral' | 'info';

const bookingStatusTones: Record<BookingStatus, Tone> = {
  [BookingStatus.Pending]: 'warning',
  [BookingStatus.Confirmed]: 'success',
  [BookingStatus.Cancelled]: 'danger',
  [BookingStatus.Expired]: 'danger',
  [BookingStatus.Completed]: 'neutral',
};

const hireStatusTones: Record<HireRequestStatus, Tone> = {
  [HireRequestStatus.Open]: 'neutral',
  [HireRequestStatus.Quoted]: 'info',
  [HireRequestStatus.Accepted]: 'success',
  [HireRequestStatus.Cancelled]: 'danger',
  [HireRequestStatus.Expired]: 'neutral',
};

export const tripTypeKey = (type: number): string => tripTypeKeys[type] ?? 'tripType.bus';
export const vehicleTypeKey = (type: number): string => vehicleTypeKeys[type] ?? 'vehicle.bus';
export const bookingStatusKey = (status: BookingStatus): string => bookingStatusKeys[status];
export const bookingStatusTone = (status: BookingStatus): Tone => bookingStatusTones[status];
export const paymentStateKey = (state: number): string =>
  paymentStateKeys[state] ?? 'payment.unpaid';
export const paymentMethodKey = (method: number): string =>
  paymentMethodKeys[method] ?? 'payment.methodCard';
export const genderKey = (gender: number): string => genderKeys[gender] ?? 'gender.unspecified';
export const hireStatusKey = (status: HireRequestStatus): string => hireStatusKeys[status];
export const hireStatusTone = (status: HireRequestStatus): Tone => hireStatusTones[status];
