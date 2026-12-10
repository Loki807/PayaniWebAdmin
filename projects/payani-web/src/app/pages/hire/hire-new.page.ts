import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import {
  BookingApi,
  TransferDirection,
  TripType,
  VehicleType,
} from '@payani/shared/api/booking-api';
import { StopResponse, TransferOption, TripApi } from '@payani/shared/api/trip-api';
import { catchError, of } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { errorText } from '../../core/errors';
import {
  HireForm,
  earliestPickup,
  hireFormProblem,
  toHireRequest,
  withAirportAddresses,
} from '../../core/hire';
import { vehicleTypeKey } from '../../core/labels';
import { LanguageService } from '../../core/language.service';
import { displayPhone } from '../../core/phone';
import { pageSeo } from '../../core/seo.service';
import { StopsService } from '../../core/stops.service';
import { MoneyPipe } from '../../shared/format.pipes';
import { ok } from '../../core/resource';

/** A private van or an airport transfer: fixed prices where the airport has them, otherwise operators quote. */
@Component({
  selector: 'pw-hire-new-page',
  imports: [TranslatePipe, FormsModule, RouterLink, MoneyPipe],
  templateUrl: './hire-new.page.html',
  styleUrl: './hire-new.page.scss',
})
export class HireNewPage {
  protected readonly ok = ok;
  private readonly bookingApi = inject(BookingApi);
  private readonly tripApi = inject(TripApi);
  private readonly stops = inject(StopsService);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);
  protected readonly auth = inject(AuthService);
  protected readonly language = inject(LanguageService);

  protected readonly Airport = TripType.AirportTransfer;
  protected readonly PrivateHire = TripType.PrivateHire;
  protected readonly FromAirport = TransferDirection.FromAirport;
  protected readonly ToAirport = TransferDirection.ToAirport;
  protected readonly vehicleTypes = [VehicleType.Van, VehicleType.Car, VehicleType.Bus];
  protected readonly vehicleTypeKey = vehicleTypeKey;
  protected readonly earliest = earliestPickup();

  protected readonly form = signal<HireForm>(this.blankForm());
  protected readonly error = signal<string | null>(null);
  protected readonly sending = signal(false);

  protected readonly airports = rxResource({
    params: () => this.language.current(),
    stream: ({ params }) => this.stops.airports(params),
  });
  protected readonly rates = rxResource({
    params: () => {
      const form = this.form();
      return form.tripType === TripType.AirportTransfer && form.airportStopId
        ? {
            airport: form.airportStopId,
            passengers: form.passengerCount,
            lang: this.language.current(),
          }
        : undefined;
    },
    stream: ({ params }) =>
      this.tripApi
        .getTransfers(params.airport, undefined, params.passengers, params.lang)
        .pipe(catchError(() => of<TransferOption[]>([]))),
  });
  protected readonly isAirport = computed(() => this.form().tripType === TripType.AirportTransfer);

  constructor() {
    pageSeo((translate) => ({
      title: translate.instant('hire.title'),
      description: translate.instant('hire.seoDescription'),
      path: '/hire',
    }));
  }

  protected update(change: Partial<HireForm>): void {
    this.error.set(null);
    this.form.update((form) => ({ ...form, ...change }));
  }

  protected chooseType(tripType: TripType.PrivateHire | TripType.AirportTransfer): void {
    this.update({
      tripType,
      transferRate: undefined,
      direction:
        tripType === TripType.AirportTransfer
          ? TransferDirection.FromAirport
          : TransferDirection.None,
    });
  }

  protected chooseAirport(airport: StopResponse | undefined): void {
    this.update({
      airportStopId: airport?.id,
      airportName: airport?.name,
      transferRate: undefined,
    });
  }

  protected chooseRate(id: string): void {
    this.update({ transferRate: (ok(this.rates) ?? []).find((rate) => rate.id === id) });
  }

  protected number(value: unknown, min: number, max: number): number {
    const parsed = Math.round(Number(value));
    return Number.isFinite(parsed) ? Math.min(Math.max(parsed, min), max) : min;
  }

  protected submit(): void {
    if (!this.auth.isSignedIn()) {
      void this.router.navigate(['/sign-in'], { queryParams: { next: '/hire' } });
      return;
    }
    const form = withAirportAddresses(this.form());
    const problem = hireFormProblem(form);
    if (problem) {
      this.error.set(this.translate.instant(problem));
      return;
    }

    this.sending.set(true);
    this.error.set(null);
    this.bookingApi.postHireRequests(toHireRequest(form)).subscribe({
      next: (request) => void this.router.navigate(['/hire', request.id]),
      error: (failure: unknown) => {
        this.sending.set(false);
        this.error.set(errorText(failure, this.translate));
      },
    });
  }

  private blankForm(): HireForm {
    const user = this.auth.user();
    const first = earliestPickup();
    return {
      tripType: TripType.AirportTransfer,
      direction: TransferDirection.FromAirport,
      airportStopId: undefined,
      airportName: undefined,
      transferRate: undefined,
      pickupAddress: '',
      dropAddress: '',
      isoDate: first.isoDate,
      time: first.time,
      passengerCount: 2,
      luggageCount: 2,
      vehicleType: VehicleType.Van,
      needsAirConditioning: true,
      flightNumber: '',
      notes: '',
      contactName: user?.fullName ?? '',
      contactPhone: user?.phoneNumber ? displayPhone(user.phoneNumber) : '',
    };
  }
}
