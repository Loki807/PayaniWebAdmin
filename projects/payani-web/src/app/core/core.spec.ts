import { PassengerGender, PaymentMethod, SeatStatus } from '@payani/shared/api/booking-api';
import {
  SeatLayoutResponse,
  SeatType,
  TripSearchResult,
  VehicleType,
} from '@payani/shared/api/trip-api';
import { cashAllowed, checkoutProblems, CheckoutForm, toBookingRequest } from './checkout';
import { clock } from './checkout-store';
import { addDays, colomboHour, colomboToday, colomboToUtc, formatMoney, isIsoDate } from './format';
import { earliestPickup } from './hire';
import { displayPhone, normalizePhone } from './phone';
import { applyFilters, emptyFilters, timeOfDay } from './search';
import { buildSeatGrid, stillFree, toggleSeat } from './seat-map';
import { matchStops } from './stops.service';
import { parseTicketCodes, ticketPayload } from './ticket';
import { robotsTxt, sitemapXml } from '../../sitemap';

describe('phone numbers', () => {
  it('turns Sri Lankan numbers into +94 form', () => {
    expect(normalizePhone('077 123 4567')).toBe('+94771234567');
    expect(normalizePhone('771234567')).toBe('+94771234567');
    expect(normalizePhone('0094771234567')).toBe('+94771234567');
    expect(normalizePhone('+44 7700 900123')).toBe('+447700900123');
  });

  it('rejects numbers that are not mobile numbers', () => {
    expect(normalizePhone('')).toBeNull();
    expect(normalizePhone('0112345678')).toBeNull();
    expect(normalizePhone('12345')).toBeNull();
  });

  it('shows +94 numbers the local way', () => {
    expect(displayPhone('+94771234567')).toBe('077 123 4567');
    expect(displayPhone('+447700900123')).toBe('+447700900123');
  });
});

describe('dates and money', () => {
  it('works in Sri Lanka time', () => {
    expect(colomboToday(new Date('2026-12-10T19:00:00Z'))).toBe('2026-12-11');
    expect(colomboToUtc('2026-12-12', 21, 30)).toBe('2026-12-12T16:00:00.000Z');
    expect(colomboHour('2026-12-12T16:00:00Z')).toBe(21);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('checks ISO dates and formats rupees', () => {
    expect(isIsoDate('2026-12-12')).toBe(true);
    expect(isIsoDate('12/12/2026')).toBe(false);
    expect(formatMoney(1250)).toBe('LKR 1,250.00');
    expect(clock(65)).toBe('1:05');
    expect(clock(-3)).toBe('0:00');
  });

  it('offers hire pickups at least two hours ahead on a quarter hour', () => {
    expect(earliestPickup(new Date('2026-12-10T08:07:00Z'))).toEqual({
      isoDate: '2026-12-10',
      time: '15:45',
    });
  });
});

const layout: SeatLayoutResponse = {
  id: 'l',
  name: 'Van',
  vehicleType: VehicleType.Van,
  rows: 2,
  columns: 3,
  decks: 1,
  seatCount: 3,
  cells: [
    {
      seatNumber: 'D',
      deck: 1,
      row: 1,
      column: 1,
      seatType: SeatType.Driver,
      isWindow: false,
      isBookable: false,
      ladiesOnly: false,
    },
    {
      seatNumber: '1',
      deck: 1,
      row: 1,
      column: 3,
      seatType: SeatType.Standard,
      isWindow: true,
      isBookable: true,
      ladiesOnly: false,
    },
    {
      seatNumber: '2',
      deck: 1,
      row: 2,
      column: 1,
      seatType: SeatType.Standard,
      isWindow: true,
      isBookable: true,
      ladiesOnly: true,
    },
    {
      seatNumber: '3',
      deck: 1,
      row: 2,
      column: 3,
      seatType: SeatType.Standard,
      isWindow: true,
      isBookable: true,
      ladiesOnly: false,
    },
  ],
};
const states = [
  { seatNumber: '1', status: SeatStatus.Available, ladiesOnly: false },
  { seatNumber: '2', status: SeatStatus.Available, ladiesOnly: true },
  { seatNumber: '3', status: SeatStatus.Booked, ladiesOnly: false },
];

describe('seat map', () => {
  it('lays seats out with their live state', () => {
    const [deck] = buildSeatGrid(layout, states, ['1']);
    expect(deck!.rows).toHaveLength(2);
    expect(deck!.rows[0]![0]).toEqual({ kind: 'driver' });
    expect(deck!.rows[0]![1]).toEqual({ kind: 'empty' });
    expect(deck!.rows[0]![2]).toMatchObject({ kind: 'seat', seatNumber: '1', state: 'selected' });
    expect(deck!.rows[1]![0]).toMatchObject({
      seatNumber: '2',
      state: 'available',
      ladiesOnly: true,
    });
    expect(deck!.rows[1]![2]).toMatchObject({ seatNumber: '3', state: 'booked' });
  });

  it('picks free seats up to the limit and lets them go again', () => {
    const [deck] = buildSeatGrid(layout, states, []);
    const free = deck!.rows[0]![2]!;
    const booked = deck!.rows[1]![2]!;
    expect(toggleSeat([], free, 10)).toEqual(['1']);
    expect(toggleSeat(['1'], free, 10)).toEqual([]);
    expect(toggleSeat([], booked, 10)).toEqual([]);
    expect(toggleSeat(['2'], free, 1)).toEqual(['2']);
  });

  it('drops picks that someone else took', () => {
    expect(stillFree(['1', '3'], states)).toEqual(['1']);
  });
});

function form(change: Partial<CheckoutForm> = {}): CheckoutForm {
  return {
    passengers: [
      {
        seatNumber: '2',
        fullName: 'Kavitha Raj',
        phoneNumber: '0771234567',
        gender: PassengerGender.Female,
      },
    ],
    contactName: 'Kavitha Raj',
    contactPhone: '+44 7700 900123',
    contactEmail: '',
    isForSomeoneElse: true,
    pickupPointId: undefined,
    dropPointId: undefined,
    promoCode: ' welcome ',
    paymentMethod: PaymentMethod.PayHere,
    ...change,
  };
}

describe('checkout', () => {
  it('accepts a complete form and builds the request', () => {
    expect(checkoutProblems(form(), new Set(['2']))).toEqual({});
    const request = toBookingRequest('hold-1', form());
    expect(request.passengers[0]!.phoneNumber).toBe('+94771234567');
    expect(request.contact.phone).toBe('+447700900123');
    expect(request.contact.email).toBeUndefined();
    expect(request.promoCode).toBe('WELCOME');
  });

  it('marks each wrong field', () => {
    const problems = checkoutProblems(
      form({
        passengers: [
          { seatNumber: '2', fullName: 'K', phoneNumber: '12', gender: PassengerGender.Male },
        ],
        contactEmail: 'not-an-email',
        paymentMethod: undefined,
      }),
      new Set(['2']),
    );
    expect(problems).toEqual({
      'passengers.0.fullName': 'validation.name',
      'passengers.0.phoneNumber': 'validation.phone',
      'passengers.0.gender': 'validation.ladiesOnly',
      contactEmail: 'validation.email',
      paymentMethod: 'validation.paymentMethod',
    });
  });

  it('allows cash only when on and under the limit', () => {
    expect(cashAllowed({ cashEnabled: true, cashLimitPerBooking: 5000 }, 4000)).toBe(true);
    expect(cashAllowed({ cashEnabled: true, cashLimitPerBooking: 5000 }, 6000)).toBe(false);
    expect(cashAllowed({ cashEnabled: false, cashLimitPerBooking: 5000 }, 100)).toBe(false);
  });
});

describe('search results', () => {
  const trip = (id: string, departureUtc: string, fare: number, minutes: number, ac: boolean) =>
    ({
      tripId: id,
      departureUtc,
      fare,
      bookingFeePerSeat: 50,
      durationMinutes: minutes,
      hasAirConditioning: ac,
    }) as TripSearchResult;
  const trips = [
    trip('night', '2026-12-12T16:00:00Z', 3200, 480, true),
    trip('morning', '2026-12-12T00:30:00Z', 2500, 420, false),
  ];

  it('names the time of day in Sri Lanka time', () => {
    expect(timeOfDay('2026-12-12T00:30:00Z')).toBe('morning');
    expect(timeOfDay('2026-12-12T16:00:00Z')).toBe('night');
  });

  it('filters and sorts', () => {
    expect(applyFilters(trips, emptyFilters).map((t) => t.tripId)).toEqual(['morning', 'night']);
    expect(applyFilters(trips, { ...emptyFilters, acOnly: true }).map((t) => t.tripId)).toEqual([
      'night',
    ]);
    expect(applyFilters(trips, { ...emptyFilters, sort: 'duration' }).map((t) => t.tripId)).toEqual(
      ['morning', 'night'],
    );
    expect(applyFilters(trips, { ...emptyFilters, times: ['night'] }).map((t) => t.tripId)).toEqual(
      ['night'],
    );
  });

  it('suggests towns by name, code or district', () => {
    const stops = [
      {
        id: '1',
        code: 'JAF',
        name: 'Jaffna',
        district: 'Jaffna',
        stopType: 1,
        latitude: 0,
        longitude: 0,
      },
      {
        id: '2',
        code: 'CMB',
        name: 'Colombo',
        district: 'Colombo',
        stopType: 1,
        latitude: 0,
        longitude: 0,
      },
      {
        id: '3',
        code: 'KIL',
        name: 'Kilinochchi',
        district: 'Kilinochchi',
        stopType: 1,
        latitude: 0,
        longitude: 0,
      },
    ];
    expect(matchStops(stops, 'col').map((s) => s.id)).toEqual(['2']);
    expect(matchStops(stops, 'jaf').map((s) => s.id)).toEqual(['1']);
    expect(matchStops(stops, '')).toHaveLength(3);
  });
});

describe('ticket links and sitemap', () => {
  it('reads the codes in an SMS link', () => {
    expect(parseTicketCodes('f70096aa04831b1ddc3395aa.F70096AA04831B1DDC3395AB')).toEqual([
      'F70096AA04831B1DDC3395AA',
      'F70096AA04831B1DDC3395AB',
    ]);
    expect(parseTicketCodes('bad-code')).toBeNull();
    expect(parseTicketCodes('')).toBeNull();
    expect(ticketPayload('ABC12345')).toBe('payani:ticket:ABC12345');
  });

  it('lists public pages and routes', () => {
    const xml = sitemapXml('https://payani.lk/', [{ slug: 'jaffna-to-colombo' }]);
    expect(xml).toContain('<loc>https://payani.lk/bus/jaffna-to-colombo</loc>');
    expect(xml).toContain('<loc>https://payani.lk/faq</loc>');
    expect(robotsTxt('https://payani.lk')).toContain('Disallow: /bookings');
  });
});
