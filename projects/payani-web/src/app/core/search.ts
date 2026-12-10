import { TripSearchResult } from '@payani/shared/api/trip-api';
import { colomboHour } from './format';

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night';
export type SortOrder = 'departure' | 'price' | 'duration';

export interface ResultFilters {
  acOnly: boolean;
  times: TimeOfDay[];
  sort: SortOrder;
}

export const emptyFilters: ResultFilters = { acOnly: false, times: [], sort: 'departure' };

/** Morning 05:00-11:59, afternoon 12:00-16:59, evening 17:00-20:59, night otherwise (Sri Lanka time). */
export function timeOfDay(departureUtc: string): TimeOfDay {
  const hour = colomboHour(departureUtc);
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

export function applyFilters(
  results: readonly TripSearchResult[],
  filters: ResultFilters,
): TripSearchResult[] {
  const filtered = results.filter(
    (trip) =>
      (!filters.acOnly || trip.hasAirConditioning) &&
      (filters.times.length === 0 || filters.times.includes(timeOfDay(trip.departureUtc))),
  );

  const byDeparture = (a: TripSearchResult, b: TripSearchResult) =>
    Date.parse(a.departureUtc) - Date.parse(b.departureUtc);
  const compare: Record<SortOrder, (a: TripSearchResult, b: TripSearchResult) => number> = {
    departure: byDeparture,
    price: (a, b) =>
      a.fare + a.bookingFeePerSeat - (b.fare + b.bookingFeePerSeat) || byDeparture(a, b),
    duration: (a, b) => a.durationMinutes - b.durationMinutes || byDeparture(a, b),
  };
  return [...filtered].sort(compare[filters.sort]);
}
