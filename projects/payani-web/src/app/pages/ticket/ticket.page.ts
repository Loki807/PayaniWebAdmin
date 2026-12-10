import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { pageSeo } from '../../core/seo.service';
import { parseTicketCodes, ticketPayload } from '../../core/ticket';
import { QrCode } from '../../shared/qr-code';

/**
 * The link in the booking SMS (/t/CODE1.CODE2): the QR codes to show the driver, with no sign-in needed, so a
 * passenger can board with only the SMS on their phone. The codes are the tickets; nothing else is shown.
 */
@Component({
  selector: 'pw-ticket-page',
  imports: [TranslatePipe, RouterLink, QrCode],
  template: `
    <div class="container page narrow">
      @if (codes(); as list) {
        <h1>{{ 'ticket.title' | translate }}</h1>
        <p class="muted">{{ 'ticket.showDriver' | translate }}</p>
        <div class="tickets">
          @for (code of list; track code; let index = $index) {
            <div class="card ticket">
              @if (list.length > 1) {
                <span class="muted small">{{
                  'ticket.number' | translate: { number: index + 1, total: list.length }
                }}</span>
              }
              <pw-qr-code [payload]="payload(code)" [label]="code" [size]="240" />
              <code>{{ code }}</code>
            </div>
          }
        </div>
        <p class="muted small">
          {{ 'ticket.seeBooking' | translate }}
          <a routerLink="/bookings">{{ 'nav.bookings' | translate }}</a>
        </p>
      } @else {
        <div class="card empty">
          <h1>{{ 'ticket.badLink' | translate }}</h1>
          <a routerLink="/bookings" class="button">{{ 'nav.bookings' | translate }}</a>
        </div>
      }
    </div>
  `,
  styles: `
    .tickets {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 1rem;
    }
    .ticket {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.5rem;
    }
    code {
      font-size: 1.2rem;
      letter-spacing: 0.1em;
    }
    .empty {
      text-align: center;
      padding: 2rem 1rem;
    }
  `,
})
export class TicketPage {
  readonly link = input.required<string>({ alias: 'codes' });
  protected readonly codes = computed(() => parseTicketCodes(this.link()));
  protected readonly payload = ticketPayload;

  constructor() {
    pageSeo((translate) => ({
      title: translate.instant('ticket.title'),
      description: '',
      path: '/t',
      noIndex: true,
    }));
  }
}
