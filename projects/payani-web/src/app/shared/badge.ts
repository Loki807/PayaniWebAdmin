import { Component, input } from '@angular/core';
import { Tone } from '../core/labels';

@Component({
  selector: 'pw-badge',
  template: `<span class="badge badge--{{ tone() }}"><ng-content /></span>`,
})
export class Badge {
  readonly tone = input<Tone>('neutral');
}
