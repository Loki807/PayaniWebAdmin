import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { HoldResponse } from '@payani/shared/api/booking-api';
import { TripSegmentQuote } from '@payani/shared/api/trip-api';

export interface ActiveCheckout {
  hold: HoldResponse;
  quote: TripSegmentQuote;
  /** When the seats are released, as epoch milliseconds in this browser's clock. */
  deadline: number;
}

const storageKey = 'payani.web.checkout';

/**
 * The seats held for the checkout page. Kept in sessionStorage so a reload of the checkout page keeps the hold;
 * the deadline uses the server's secondsLeft, so a wrong clock on the visitor's computer does not matter.
 */
@Injectable({ providedIn: 'root' })
export class CheckoutStore {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly active = signal<ActiveCheckout | null>(this.load());

  start(hold: HoldResponse, quote: TripSegmentQuote, now = Date.now()): void {
    this.save({ hold, quote, deadline: now + hold.secondsLeft * 1000 });
  }

  clear(): void {
    this.save(null);
  }

  private save(value: ActiveCheckout | null): void {
    this.active.set(value);
    if (!this.browser) {
      return;
    }
    if (value) {
      sessionStorage.setItem(storageKey, JSON.stringify(value));
    } else {
      sessionStorage.removeItem(storageKey);
    }
  }

  private load(): ActiveCheckout | null {
    if (!this.browser) {
      return null;
    }
    try {
      const raw = sessionStorage.getItem(storageKey);
      const value = raw ? (JSON.parse(raw) as ActiveCheckout) : null;
      return value && value.deadline > Date.now() ? value : null;
    } catch {
      return null;
    }
  }
}

/** mm:ss for a countdown. */
export function clock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
}
