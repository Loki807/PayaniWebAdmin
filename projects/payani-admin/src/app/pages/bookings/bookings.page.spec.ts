import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import {
  BOOKING_API_BASE_URL,
  BookingResponse,
  BookingStatus,
  PaymentMethod,
  PaymentState,
  TripType,
} from '@payani/shared/api/booking-api';
import { AuthService } from '../../core/auth.service';
import { Roles } from '../../core/roles';
import { anyRoute, jsonBlob, settle } from '../../testing/fixtures';
import { BookingsPage } from './bookings.page';

function booking(overrides: Partial<BookingResponse> = {}): BookingResponse {
  return {
    id: 'b1',
    reference: 'PY-ABCD1234',
    tripId: 't1',
    tripType: TripType.Bus,
    status: BookingStatus.Confirmed,
    paymentMethod: PaymentMethod.CashToDriver,
    paymentState: PaymentState.CashDue,
    departureUtc: new Date(Date.now() + 86_400_000).toISOString(),
    departureLocal: '',
    seatSubtotal: 3200,
    bookingFee: 50,
    discountAmount: 0,
    totalAmount: 3250,
    currency: 'LKR',
    contactName: 'Anu',
    contactPhone: '+94771112230',
    isForSomeoneElse: false,
    createdAt: new Date().toISOString(),
    refundAmount: 0,
    refundRules: [],
    passengers: [],
    canReview: false,
    ...overrides,
  };
}

describe('BookingsPage', () => {
  function create(roles: string[]) {
    TestBed.configureTestingModule({
      imports: [BookingsPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter(anyRoute),
        provideTranslateService(),
        MessageService,
        { provide: BOOKING_API_BASE_URL, useValue: '' },
        {
          provide: AuthService,
          useValue: {
            hasAnyRole: (wanted: readonly string[]) => wanted.some((role) => roles.includes(role)),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(BookingsPage);
    const http = TestBed.inject(HttpTestingController);
    return { page: fixture.componentInstance as unknown as Record<string, unknown>, fixture, http };
  }

  it('lets finance record cash but not cancel', () => {
    const { page } = create([Roles.Finance]);
    const canCollect = page['canCollect'] as (b: BookingResponse) => boolean;
    const canCancel = page['canCancel'] as (b: BookingResponse) => boolean;

    expect(canCollect.call(page, booking())).toBe(true);
    expect(canCancel.call(page, booking())).toBe(false);
    expect(canCollect.call(page, booking({ paymentState: PaymentState.Paid }))).toBe(false);
  });

  it('lets operations cancel a live booking before departure only', () => {
    const { page } = create([Roles.Operations]);
    const canCancel = page['canCancel'] as (b: BookingResponse) => boolean;

    expect(canCancel.call(page, booking())).toBe(true);
    expect(canCancel.call(page, booking({ status: BookingStatus.Cancelled }))).toBe(false);
    expect(canCancel.call(page, booking({ departureUtc: '2020-01-01T00:00:00Z' }))).toBe(false);
  });

  it('sends the admin cancellation with the refund choice', async () => {
    const { page, http } = create([Roles.Operations]);
    (page['detail'] as { set(value: BookingResponse): void }).set(booking());
    page['cancelReason'] = '  Customer called  ';
    page['fullRefund'] = true;

    (page['cancel'] as () => void).call(page);
    const request = http.expectOne('/api/booking/admin/bookings/b1/cancel');
    expect(JSON.parse(request.request.body as string)).toEqual({
      reason: 'Customer called',
      fullRefund: true,
    });
    request.flush(jsonBlob(booking({ status: BookingStatus.Cancelled, refundAmount: 3250 })));
    await settle();

    expect((page['detail'] as () => BookingResponse)().status).toBe(BookingStatus.Cancelled);
  });
});
