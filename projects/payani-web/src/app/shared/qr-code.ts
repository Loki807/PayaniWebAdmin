import { isPlatformBrowser } from '@angular/common';
import { Component, PLATFORM_ID, effect, inject, input, signal } from '@angular/core';
import { toDataURL } from 'qrcode';

/** A QR code image for a ticket. Drawn in the browser (ticket pages are not server rendered). */
@Component({
  selector: 'pw-qr-code',
  template: `
    @if (image(); as src) {
      <img [src]="src" [alt]="label()" [width]="size()" [height]="size()" />
    } @else {
      <div class="placeholder" [style.width.px]="size()" [style.height.px]="size()"></div>
    }
  `,
  styles: `
    :host {
      display: inline-block;
      line-height: 0;
    }
    img,
    .placeholder {
      border-radius: 8px;
      background: #fff;
    }
  `,
})
export class QrCode {
  readonly payload = input.required<string>();
  readonly label = input('');
  readonly size = input(200);
  protected readonly image = signal<string | null>(null);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  constructor() {
    effect(() => {
      const payload = this.payload();
      const size = this.size();
      if (!this.browser) {
        return;
      }
      toDataURL(payload, { errorCorrectionLevel: 'M', margin: 2, width: size * 2 }).then(
        (url) => this.image.set(url),
        () => this.image.set(null),
      );
    });
  }
}
