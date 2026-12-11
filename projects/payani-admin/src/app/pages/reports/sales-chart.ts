import { DecimalPipe } from '@angular/common';
import { Component, computed, input, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { DailyPoint } from '@payani/shared/api/reporting-api';

const Width = 1000;
const Height = 220;
const Top = 12;
const Bottom = 24;
const Left = 56;
const Gap = 2;

interface Bar {
  point: DailyPoint;
  x: number;
  y: number;
  width: number;
  height: number;
  path: string;
  label: string | null;
}

/** Daily sales as one series of bars (rounded at the data end), with a hover read-out per day. */
@Component({
  selector: 'pa-sales-chart',
  imports: [DecimalPipe, TranslatePipe],
  template: `
    <figure class="sales-chart">
      <svg
        [attr.viewBox]="'0 0 ' + width + ' ' + height"
        role="img"
        [attr.aria-label]="ariaLabel()"
        (mouseleave)="hovered.set(null)"
      >
        @for (tick of ticks(); track tick.value) {
          <line
            class="grid"
            [attr.x1]="left"
            [attr.x2]="width"
            [attr.y1]="tick.y"
            [attr.y2]="tick.y"
          />
          <text class="axis" [attr.x]="left - 6" [attr.y]="tick.y + 4" text-anchor="end">
            {{ tick.label }}
          </text>
        }
        @for (bar of bars(); track bar.point.date) {
          <g (mouseenter)="hovered.set(bar)">
            <rect
              class="hit"
              [attr.x]="bar.x - gap / 2"
              [attr.y]="top"
              [attr.width]="bar.width + gap"
              [attr.height]="height - top - bottom"
            />
            <path class="bar" [class.active]="hovered() === bar" [attr.d]="bar.path" />
          </g>
          @if (bar.label) {
            <text
              class="axis"
              [attr.x]="bar.x + bar.width / 2"
              [attr.y]="height - 6"
              text-anchor="middle"
            >
              {{ bar.label }}
            </text>
          }
        }
      </svg>
      @if (hovered(); as bar) {
        <figcaption class="readout">
          <strong>{{ bar.point.date }}</strong>
          <span
            >{{ 'reports.sales' | translate }}: {{ currency() }}
            {{ bar.point.sales | number: '1.0-0' }}</span
          >
          <span>{{ 'reports.bookings' | translate }}: {{ bar.point.bookings }}</span>
          <span>{{ 'reports.seats' | translate }}: {{ bar.point.seats }}</span>
          <span
            >{{ 'reports.platformRevenue' | translate }}: {{ currency() }}
            {{ bar.point.platformRevenue | number: '1.0-0' }}</span
          >
        </figcaption>
      }
    </figure>
  `,
  styles: `
    .sales-chart {
      position: relative;
      margin: 0;
    }
    svg {
      width: 100%;
      height: auto;
      display: block;
    }
    .grid {
      stroke: var(--p-surface-200);
      stroke-width: 1;
    }
    .axis {
      fill: var(--p-surface-500);
      font-size: 11px;
    }
    .hit {
      fill: transparent;
    }
    .bar {
      fill: var(--p-primary-400);
    }
    .bar.active {
      fill: var(--p-primary-600);
    }
    .readout {
      position: absolute;
      top: 0;
      right: 0;
      display: flex;
      flex-wrap: wrap;
      gap: 0.25rem 0.75rem;
      padding: 0.35rem 0.6rem;
      border-radius: 0.5rem;
      border: 1px solid var(--p-surface-200);
      background: var(--p-surface-0);
      font-size: 0.85rem;
    }
  `,
})
export class SalesChart {
  readonly points = input.required<DailyPoint[]>();
  readonly currency = input('LKR');
  readonly ariaLabel = input('');

  protected readonly width = Width;
  protected readonly height = Height;
  protected readonly top = Top;
  protected readonly bottom = Bottom;
  protected readonly left = Left;
  protected readonly gap = Gap;
  protected readonly hovered = signal<Bar | null>(null);

  private readonly max = computed(() => niceMax(Math.max(0, ...this.points().map((p) => p.sales))));

  protected readonly ticks = computed(() => {
    const max = this.max();
    return [0, 0.5, 1].map((share) => ({
      value: max * share,
      y: this.scale(max * share),
      label: compact(max * share),
    }));
  });

  protected readonly bars = computed<Bar[]>(() => {
    const points = this.points();
    if (points.length === 0) {
      return [];
    }

    const slot = (Width - Left) / points.length;
    const width = Math.max(1, slot - Gap);
    const labelEvery = Math.ceil(points.length / 8);
    return points.map((point, index) => {
      const x = Left + index * slot + Gap / 2;
      const y = this.scale(point.sales);
      const height = Height - Bottom - y;
      return {
        point,
        x,
        y,
        width,
        height,
        path: roundedTop(x, y, width, height, Math.min(4, width / 2)),
        label: index % labelEvery === 0 ? point.date.slice(5) : null,
      };
    });
  });

  private scale(value: number): number {
    const max = this.max();
    const plot = Height - Top - Bottom;
    return Height - Bottom - (max === 0 ? 0 : (value / max) * plot);
  }
}

/** A bar anchored to the baseline with the data end rounded. */
function roundedTop(x: number, y: number, width: number, height: number, radius: number): string {
  if (height <= 0) {
    return '';
  }

  const r = Math.min(radius, height);
  const bottom = y + height;
  return [
    `M${x},${bottom}`,
    `V${y + r}`,
    `Q${x},${y} ${x + r},${y}`,
    `H${x + width - r}`,
    `Q${x + width},${y} ${x + width},${y + r}`,
    `V${bottom}`,
    'Z',
  ].join(' ');
}

/** Rounds the axis top up to 1, 2 or 5 times a power of ten. */
export function niceMax(value: number): number {
  if (value <= 0) {
    return 0;
  }

  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 5, 10].find((factor) => factor * power >= value) ?? 10;
  return step * power;
}

function compact(value: number): string {
  if (value >= 1_000_000) {
    return `${+(value / 1_000_000).toFixed(1)}M`;
  }

  if (value >= 1_000) {
    return `${+(value / 1_000).toFixed(1)}k`;
  }

  return `${Math.round(value)}`;
}
