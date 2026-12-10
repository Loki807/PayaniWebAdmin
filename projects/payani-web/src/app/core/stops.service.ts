import { Injectable, inject } from '@angular/core';
import { StopResponse, StopType, TripApi } from '@payani/shared/api/trip-api';
import { Observable, catchError, of, shareReplay, throwError } from 'rxjs';

/** The stop list for the search form, fetched once per language. */
@Injectable({ providedIn: 'root' })
export class StopsService {
  private readonly api = inject(TripApi);
  private readonly cache = new Map<string, Observable<StopResponse[]>>();

  all(language: string): Observable<StopResponse[]> {
    let stops = this.cache.get(language);
    if (!stops) {
      stops = this.api.getStops(undefined, undefined, language).pipe(
        catchError((error: unknown) => {
          this.cache.delete(language);
          return throwError(() => error);
        }),
        shareReplay(1),
      );
      this.cache.set(language, stops);
    }
    return stops;
  }

  airports(language: string): Observable<StopResponse[]> {
    return this.api
      .getStops(undefined, StopType.Airport, language)
      .pipe(catchError(() => of<StopResponse[]>([])));
  }
}

/** Stops whose name, code or district starts a word with the typed text, best matches first. */
export function matchStops(
  stops: readonly StopResponse[],
  text: string,
  limit = 8,
): StopResponse[] {
  const query = text.trim().toLocaleLowerCase();
  if (query === '') {
    return stops.slice(0, limit);
  }

  const score = (stop: StopResponse): number => {
    const name = stop.name.toLocaleLowerCase();
    if (name.startsWith(query) || stop.code.toLocaleLowerCase() === query) return 0;
    if (name.split(/[\s-]+/).some((word) => word.startsWith(query))) return 1;
    if (stop.district.toLocaleLowerCase().startsWith(query)) return 2;
    return name.includes(query) ? 3 : -1;
  };

  return stops
    .map((stop) => ({ stop, rank: score(stop) }))
    .filter((item) => item.rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.stop.name.localeCompare(b.stop.name))
    .slice(0, limit)
    .map((item) => item.stop);
}
