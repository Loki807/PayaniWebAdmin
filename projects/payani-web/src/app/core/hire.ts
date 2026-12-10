import {
  BookingStatus,
  CreateHireRequest,
  HireQuoteResponse,
  HireRequestStatus,
  QuoteStatus,
  TransferDirection,
  TripType,
  VehicleType,
} from '@payani/shared/api/booking-api';
import { TransferOption } from '@payani/shared/api/trip-api';
import { colomboToUtc } from './format';
import { normalizePhone } from './phone';

/** Booking Service takes requests at least 2 hours before pickup. */
export const minimumLeadMinutes = 120;
const colomboOffsetMinutes = 330;

/** The first pickup time worth offering: now plus the lead time, rounded up to the next quarter hour (Colombo). */
export function earliestPickup(now = new Date()): { isoDate: string; time: string } {
  const local = new Date(now.getTime() + (colomboOffsetMinutes + minimumLeadMinutes) * 60_000);
  const quarter = Math.ceil((local.getUTCMinutes() + local.getUTCSeconds() / 60) / 15) * 15;
  local.setUTCMinutes(quarter, 0, 0);
  const time = `${String(local.getUTCHours()).padStart(2, '0')}:${String(local.getUTCMinutes()).padStart(2, '0')}`;
  return { isoDate: local.toISOString().slice(0, 10), time };
}

export interface HireForm {
  tripType: TripType.PrivateHire | TripType.AirportTransfer;
  direction: TransferDirection;
  airportStopId: string | undefined;
  airportName: string | undefined;
  transferRate: TransferOption | undefined;
  pickupAddress: string;
  dropAddress: string;
  isoDate: string;
  /** HH:mm, Sri Lanka time. */
  time: string;
  passengerCount: number;
  luggageCount: number;
  vehicleType: VehicleType;
  needsAirConditioning: boolean;
  flightNumber: string;
  notes: string;
  contactName: string;
  contactPhone: string;
}

function pickupUtc(form: HireForm): string {
  const [hour, minute] = form.time.split(':').map(Number) as [number, number];
  return colomboToUtc(form.isoDate, hour, minute);
}

/** The address on the airport side is the airport itself. */
export function withAirportAddresses(form: HireForm): HireForm {
  if (form.tripType !== TripType.AirportTransfer || form.airportName === undefined) {
    return form;
  }
  return form.direction === TransferDirection.FromAirport
    ? { ...form, pickupAddress: form.airportName }
    : { ...form, dropAddress: form.airportName };
}

/** The first problem with the form as a translation key, or null when it can be sent. */
export function hireFormProblem(form: HireForm, now = new Date()): string | null {
  if (form.tripType === TripType.AirportTransfer) {
    if (form.airportStopId === undefined) return 'hire.errors.airport';
    if (form.direction === TransferDirection.None) return 'hire.errors.direction';
  }
  if (form.pickupAddress.trim().length < 3) return 'hire.errors.pickup';
  if (form.dropAddress.trim().length < 3) return 'hire.errors.drop';
  if (
    !/^\d{2}:\d{2}$/.test(form.time) ||
    Date.parse(pickupUtc(form)) < now.getTime() + minimumLeadMinutes * 60_000
  ) {
    return 'hire.errors.tooSoon';
  }
  if (form.passengerCount < 1 || form.passengerCount > 60) return 'hire.errors.passengers';
  if (form.transferRate !== undefined && form.passengerCount > form.transferRate.maxPassengers) {
    return 'hire.errors.rateTooSmall';
  }
  if (form.flightNumber.trim() !== '' && !/^[A-Za-z0-9 ]{2,10}$/.test(form.flightNumber.trim())) {
    return 'hire.errors.flight';
  }
  if (form.contactName.trim() === '') return 'hire.errors.contactName';
  if (normalizePhone(form.contactPhone) === null) return 'validation.phone';
  return null;
}

/** The API request for a checked form. */
export function toHireRequest(form: HireForm): CreateHireRequest {
  const airport = form.tripType === TripType.AirportTransfer;
  const flight = form.flightNumber.trim();
  const notes = form.notes.trim();
  return {
    tripType: form.tripType,
    direction: airport ? form.direction : TransferDirection.None,
    airportStopId: airport ? form.airportStopId : undefined,
    transferRateId: airport ? form.transferRate?.id : undefined,
    pickupAddress: form.pickupAddress.trim(),
    dropAddress: form.dropAddress.trim(),
    pickupAtUtc: pickupUtc(form),
    passengerCount: form.passengerCount,
    luggageCount: form.luggageCount,
    // Trip Service's VehicleType has the same numbers as Booking Service's.
    vehicleType: form.transferRate
      ? (form.transferRate.vehicleType as number as VehicleType)
      : form.vehicleType,
    needsAirConditioning: form.transferRate?.hasAirConditioning ?? form.needsAirConditioning,
    flightNumber: airport && flight !== '' ? flight.toUpperCase() : undefined,
    notes: notes === '' ? undefined : notes,
    contactName: form.contactName.trim(),
    contactPhone: normalizePhone(form.contactPhone) ?? form.contactPhone,
  };
}

/** Quotes the customer can still accept, cheapest first. */
export function openQuotes(
  quotes: readonly HireQuoteResponse[],
  now = new Date(),
): HireQuoteResponse[] {
  return quotes
    .filter(
      (quote) =>
        quote.status === QuoteStatus.Offered && Date.parse(quote.validUntil) > now.getTime(),
    )
    .sort((a, b) => a.price - b.price);
}

export function isRequestOpen(status: HireRequestStatus): boolean {
  return status === HireRequestStatus.Open || status === HireRequestStatus.Quoted;
}

/** A pending card booking that can still be paid. */
export function canPay(
  booking: { status: BookingStatus; holdExpiresAtUtc?: string },
  now = new Date(),
): boolean {
  return (
    booking.status === BookingStatus.Pending &&
    booking.holdExpiresAtUtc !== undefined &&
    Date.parse(booking.holdExpiresAtUtc) > now.getTime()
  );
}
