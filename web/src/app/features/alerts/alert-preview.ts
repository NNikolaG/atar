import { Component, computed, input } from '@angular/core';

import type { ParcelAlert } from '../../core/parcels/parcel';
import { HectaresPipe } from '../../ui/hectares';
import type { Point } from '../../ui/parcel-map/map-data';

const percent = new Intl.NumberFormat('sr-Latn', { style: 'percent', maximumSignificantDigits: 2 });

@Component({
  selector: 'atar-alert-preview',
  imports: [HectaresPipe],
  template: `
    @let parcel = item().parcel;
    @if (sketch(); as shape) {
      <svg viewBox="0 0 100 100" role="img" [attr.aria-label]="'Položaj promene · ' + item().location">
        <polygon [attr.points]="shape.boundary" />
        <polygon class="change" [attr.points]="shape.change" />
      </svg>
    }
    <div>
      <div>{{ parcel.name }}@if (parcel.place) { · {{ parcel.place }} }</div>
      <div class="atar-caption">{{ parcel.type }} · {{ parcel.area | hectares }}</div>
      @if (stale()) {
        <div class="share">Upozorenje se odnosi na prethodnu granicu.</div>
      } @else if (share(); as value) {
        <div class="share">Promena na {{ value }} parcele</div>
      }
    </div>
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: var(--atar-gap-stack);
      padding: var(--atar-gap-inline) var(--atar-gap-control) var(--atar-gap-stack);
      font: var(--atar-label);
      overflow-wrap: anywhere;
    }
    svg {
      width: 6rem;
      flex: none;
      stroke: var(--atar-metadata);
      fill: var(--atar-row-selected);
      stroke-width: 1.5;
      stroke-linejoin: round;
    }
    @container (max-width: 30rem) {
      :host { display: grid; grid-template-columns: auto 1fr; gap: var(--atar-gap-inline) var(--atar-gap-stack); }
      :host > div { display: contents; }
      svg { grid-row: 1 / span 3; }
      :host > div > div { grid-column: 2; }
      :host:not(:has(svg)) > div > div, fieldset { grid-column: 1 / -1; }
    }
    .atar-segments label { flex: auto; }
    .change { stroke: var(--atar-warning); fill: var(--atar-warning); }
    .share { margin-block-start: var(--atar-gap-inline); }
  `,
})
export class AlertPreview {
  readonly item = input.required<ParcelAlert>();
  protected readonly stale = computed(() => Date.parse(this.item().createdAt) < Date.parse(this.item().parcel.geometryUpdatedAt));
  protected readonly share = computed(() => {
    const { area, parcel } = this.item();
    return parcel.area > 0 ? percent.format(area / parcel.area) : null;
  });

  protected readonly sketch = computed(() => {
    const { zone: change, parcel: { boundary, center } } = this.item();
    if (this.stale() || !change?.length || !boundary.length) return null;
    // Obe konture koriste istu lokalnu projekciju, sa severom na vrhu.
    const ratio = Math.cos(center[1] * Math.PI / 180);
    const points = [...boundary, ...change];
    const xs = points.map(([x]) => x);
    const ys = points.map(([, y]) => y);
    const width = Math.max(...xs) - Math.min(...xs);
    const height = Math.max(...ys) - Math.min(...ys);
    const scale = 90 / Math.max(width * ratio, height);
    if (!Number.isFinite(scale)) return null;
    const cx = Math.min(...xs) + width / 2;
    const cy = Math.min(...ys) + height / 2;
    const project = (ring: Point[]) => ring.map(([x, y]) =>
      `${50 + (x - cx) * ratio * scale},${50 - (y - cy) * scale}`).join(' ');
    return { boundary: project(boundary), change: project(change) };
  });
}
