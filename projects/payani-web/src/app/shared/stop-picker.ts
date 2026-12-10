import { Component, computed, input, linkedSignal, model, signal } from '@angular/core';
import { StopResponse } from '@payani/shared/api/trip-api';
import { matchStops } from '../core/stops.service';

let nextId = 0;

/** A text box that suggests towns as you type (name, code or district); picking one sets the stop id. */
@Component({
  selector: 'pw-stop-picker',
  template: `
    <label class="field" [for]="inputId">
      <span class="field__label">{{ label() }}</span>
      <input
        [id]="inputId"
        type="text"
        role="combobox"
        autocomplete="off"
        [attr.aria-expanded]="open()"
        [attr.aria-controls]="listId"
        [attr.aria-activedescendant]="open() && matches().length ? listId + '-' + active() : null"
        [attr.aria-invalid]="invalid() || null"
        [placeholder]="placeholder()"
        [value]="text()"
        (input)="typed($any($event.target).value)"
        (focus)="focus()"
        (blur)="blur()"
        (keydown)="key($event)"
      />
    </label>
    @if (open() && matches().length > 0) {
      <ul class="options" role="listbox" [id]="listId">
        @for (stop of matches(); track stop.id; let index = $index) {
          <li
            role="option"
            [id]="listId + '-' + index"
            [class.active]="index === active()"
            [attr.aria-selected]="stop.id === value()"
            (mousedown)="$event.preventDefault(); choose(stop)"
          >
            <strong>{{ stop.name }}</strong>
            <span class="muted">{{ stop.district }}</span>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    :host {
      display: block;
      position: relative;
    }
    .options {
      position: absolute;
      z-index: 20;
      left: 0;
      right: 0;
      top: 100%;
      margin: 0.25rem 0 0;
      padding: 0.25rem;
      list-style: none;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      box-shadow: 0 12px 30px rgb(15 23 42 / 0.12);
      max-height: 18rem;
      overflow-y: auto;
    }
    li {
      display: flex;
      justify-content: space-between;
      gap: 1rem;
      padding: 0.6rem 0.75rem;
      border-radius: 8px;
      cursor: pointer;
    }
    li.active,
    li:hover {
      background: var(--primary-soft);
    }
  `,
})
export class StopPicker {
  readonly stops = input.required<readonly StopResponse[]>();
  readonly label = input.required<string>();
  readonly placeholder = input('');
  readonly invalid = input(false);
  /** The chosen stop id. */
  readonly value = model<string | undefined>(undefined);

  protected readonly inputId = `stop-${nextId++}`;
  protected readonly listId = `${this.inputId}-list`;
  protected readonly open = signal(false);
  protected readonly active = signal(0);
  private readonly chosenName = computed(
    () => this.stops().find((stop) => stop.id === this.value())?.name ?? '',
  );
  /** What the box shows: the chosen town, until the visitor types something else. */
  protected readonly text = linkedSignal(() => this.chosenName());
  protected readonly matches = computed(() =>
    matchStops(this.stops(), this.text() === this.chosenName() ? '' : this.text()),
  );

  protected typed(value: string): void {
    this.text.set(value);
    this.active.set(0);
    this.open.set(true);
  }

  protected focus(): void {
    this.active.set(0);
    this.open.set(true);
  }

  protected blur(): void {
    this.open.set(false);
    this.text.set(this.chosenName());
  }

  protected choose(stop: StopResponse): void {
    this.value.set(stop.id);
    this.text.set(stop.name);
    this.open.set(false);
  }

  protected key(event: KeyboardEvent): void {
    const count = this.matches().length;
    if (event.key === 'ArrowDown' && count > 0) {
      event.preventDefault();
      this.open.set(true);
      this.active.update((index) => (index + 1) % count);
    } else if (event.key === 'ArrowUp' && count > 0) {
      event.preventDefault();
      this.active.update((index) => (index - 1 + count) % count);
    } else if (event.key === 'Enter' && this.open() && count > 0) {
      event.preventDefault();
      const stop = this.matches()[this.active()];
      if (stop) {
        this.choose(stop);
      }
    } else if (event.key === 'Escape') {
      this.blur();
    }
  }
}
