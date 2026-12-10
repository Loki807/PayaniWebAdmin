import {
  CreateBookingRequest,
  PassengerGender,
  PaymentMethod,
  PaymentOptionsResponse,
} from '@payani/shared/api/booking-api';
import { normalizePhone } from './phone';

export interface PassengerForm {
  seatNumber: string | undefined;
  fullName: string;
  phoneNumber: string;
  gender: PassengerGender;
}

export interface CheckoutForm {
  passengers: PassengerForm[];
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  isForSomeoneElse: boolean;
  pickupPointId: string | undefined;
  dropPointId: string | undefined;
  promoCode: string;
  paymentMethod: PaymentMethod | undefined;
}

/** Field problems as translation keys, keyed by field path (for example "passengers.0.fullName"). */
export type CheckoutProblems = Record<string, string>;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validName(name: string): boolean {
  const trimmed = name.trim();
  return trimmed.length >= 2 && trimmed.length <= 100;
}

/** Checks the form the way Booking Service will, so most mistakes show next to the field before sending. */
export function checkoutProblems(
  form: CheckoutForm,
  ladiesOnlySeats: ReadonlySet<string>,
): CheckoutProblems {
  const problems: CheckoutProblems = {};
  form.passengers.forEach((passenger, index) => {
    if (!validName(passenger.fullName)) {
      problems[`passengers.${index}.fullName`] = 'validation.name';
    }
    if (normalizePhone(passenger.phoneNumber) === null) {
      problems[`passengers.${index}.phoneNumber`] = 'validation.phone';
    }
    if (
      passenger.seatNumber !== undefined &&
      ladiesOnlySeats.has(passenger.seatNumber) &&
      passenger.gender !== PassengerGender.Female
    ) {
      problems[`passengers.${index}.gender`] = 'validation.ladiesOnly';
    }
  });

  if (!validName(form.contactName)) {
    problems['contactName'] = 'validation.name';
  }
  if (normalizePhone(form.contactPhone) === null) {
    problems['contactPhone'] = 'validation.phone';
  }
  if (form.contactEmail.trim() !== '' && !emailPattern.test(form.contactEmail.trim())) {
    problems['contactEmail'] = 'validation.email';
  }
  if (form.promoCode.trim().length > 30) {
    problems['promoCode'] = 'validation.promo';
  }
  if (form.paymentMethod === undefined) {
    problems['paymentMethod'] = 'validation.paymentMethod';
  }

  return problems;
}

export function toBookingRequest(holdId: string, form: CheckoutForm): CreateBookingRequest {
  const email = form.contactEmail.trim();
  const promo = form.promoCode.trim();
  return {
    holdId,
    passengers: form.passengers.map((passenger) => ({
      fullName: passenger.fullName.trim(),
      phoneNumber: normalizePhone(passenger.phoneNumber) ?? passenger.phoneNumber,
      gender: passenger.gender,
      seatNumber: passenger.seatNumber,
    })),
    contact: {
      name: form.contactName.trim(),
      phone: normalizePhone(form.contactPhone) ?? form.contactPhone,
      email: email === '' ? undefined : email,
      isForSomeoneElse: form.isForSomeoneElse,
    },
    paymentMethod: form.paymentMethod ?? PaymentMethod.PayHere,
    pickupPointId: form.pickupPointId,
    dropPointId: form.dropPointId,
    promoCode: promo === '' ? undefined : promo.toUpperCase(),
  };
}

/** Cash is offered only when the admin has it on and the booking is within the cash limit. */
export function cashAllowed(
  options: Pick<PaymentOptionsResponse, 'cashEnabled' | 'cashLimitPerBooking'>,
  total: number,
): boolean {
  return options.cashEnabled && total <= options.cashLimitPerBooking;
}
