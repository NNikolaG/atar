import { afterNextRender, Component, computed, DestroyRef, ElementRef, inject, input, model, signal } from '@angular/core';

import { DayPipe, dayTicks } from '../../ui/day';

@Component({
  selector: 'atar-parcel-timeline',
  imports: [DayPipe],
  template: `
    <div class="timeline" role="group" aria-label="Vremenska traka">
      <div class="atar-inline">
        <svg class="atar-icon" viewBox="0 0 16 16" aria-hidden="true">
          <rect x="2" y="3" width="12" height="11" rx="2"/><path d="M5 1v4m6-4v4M2 7h12"/>
        </svg>
        <output>{{ days()[index()] | day }}</output>
      </div>
      <div class="track" [class.dense]="dense()">
        <button class="atar-button step" type="button" data-icon-only data-variant="ghost"
          aria-label="Prethodni datum" [attr.aria-disabled]="index() === 0" (click)="step(-1)">
          <svg class="atar-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="m10 3-5 5 5 5"/></svg>
        </button>
        <div>
          <input type="range" class="atar-slider" #slider aria-label="Datum pregleda"
            min="0" [max]="days().length - 1" [value]="index()" [style.--atar-slider-value]="index() / (days().length - 1)"
            [attr.aria-valuetext]="days()[index()] | day" (input)="index.set(slider.valueAsNumber)">
          <div class="dates atar-caption">
            @for (day of days(); track day) {
              <button type="button" [style.--position]="$index / ($count - 1)" [attr.aria-pressed]="$index === index()" [attr.aria-label]="day | day"
                (click)="index.set($index)">{{ ticks()[$index] }}</button>
            }
          </div>
        </div>
        <button class="atar-button step" type="button" data-icon-only data-variant="ghost"
          aria-label="Sledeći datum" [attr.aria-disabled]="index() === days().length - 1" (click)="step(1)">
          <svg class="atar-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5"/></svg>
        </button>
      </div>
    </div>
  `,
  styles: `
    :host { container-type: inline-size; border-block-start: 1px solid var(--atar-divider); }
    .timeline { padding: var(--atar-gap-control) var(--atar-gap-stack); font: var(--atar-label); }
    .track {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      align-items: start;
      gap: var(--atar-gap-inline);
      margin-block-start: var(--atar-gap-tight);
    }
    output { font-variant-numeric: tabular-nums; }
    .dates { position: relative; block-size: var(--atar-target-size); }
    .dates button {
      position: absolute;
      inset-inline-start: calc(var(--atar-slider-thumb) / 2 + (100% - var(--atar-slider-thumb)) * var(--position));
      translate: -50% 0;
      background: transparent;
      border: 0;
      border-radius: var(--atar-control-radius);
      padding: 0;
      font: inherit;
      font-variant-numeric: tabular-nums;
      inline-size: calc(var(--atar-target-size) + 2 * var(--atar-gap-inline));
      block-size: var(--atar-target-size);
      color: var(--atar-text-muted);
      cursor: pointer;
      @media (hover: hover) and (pointer: fine) { &:hover { background: var(--atar-hover); color: var(--atar-text); } }
      &[aria-pressed=true] { background: var(--atar-selected); color: var(--atar-action); font-weight: 600; }
    }
    button[aria-disabled=true] { opacity: .45; cursor: default; }
    /* Datumi ispod klizača se biraju direktno; strelice trebaju samo kad datumi ne stanu. */
    .step { display: none; }
    .dense {
      grid-template-columns: auto minmax(0, 1fr) auto;
      .step { display: inline-grid; }
      .dates { display: none; }
    }
    @media (max-height: 32rem) {
      .timeline { display: flex; align-items: center; gap: var(--atar-gap-inline); padding: var(--atar-gap-tight); }
      .track { flex: 1; margin: 0; grid-template-columns: auto minmax(0, 1fr) auto; }
      .step { display: inline-grid; }
      .dates, .atar-inline svg { display: none; }
    }
  `,
})
export class ParcelTimeline {
  readonly days = input.required<readonly string[]>();
  readonly index = model.required<number>();
  protected readonly ticks = computed(() => dayTicks(this.days()));

  // Krajevi klizača zauzimaju 3 rem zajedno. Svakom razmaku između datuma ostavljamo
  // širinu godine i prostor za fokus, ukupno još 3 rem.
  private readonly width = signal(Infinity);
  protected readonly dense = computed(() => this.width() < this.days().length * 3);

  constructor() {
    const host = inject(ElementRef<HTMLElement>).nativeElement;
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      if (typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver(([entry]) => {
        this.width.set(entry.contentRect.width / parseFloat(getComputedStyle(document.documentElement).fontSize));
      });
      observer.observe(host);
      destroy.onDestroy(() => observer.disconnect());
    });
  }

  protected step(direction: number) {
    this.index.update(current => Math.max(0, Math.min(this.days().length - 1, current + direction)));
  }
}
