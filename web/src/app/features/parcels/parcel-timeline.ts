import { afterNextRender, Component, computed, DestroyRef, ElementRef, inject, input, model, signal } from '@angular/core';

import { DayPipe, dayTicks } from '../../ui/day';

@Component({
  selector: 'noro-parcel-timeline',
  imports: [DayPipe],
  template: `
    <div class="timeline" role="group" aria-label="Vremenska traka">
      <div class="noro-inline">
        <svg class="noro-icon" viewBox="0 0 16 16" aria-hidden="true">
          <rect x="2" y="3" width="12" height="11" rx="2"/><path d="M5 1v4m6-4v4M2 7h12"/>
        </svg>
        <output>Do {{ days()[index()] | day:'until' }}</output>
        <button class="noro-button latest" type="button" data-variant="ghost"
          [attr.aria-disabled]="index() === days().length - 1" (click)="index.set(days().length - 1)">Najnovije</button>
      </div>
      <div class="track" [class.dense]="dense()">
        <button class="noro-button step" type="button" data-icon-only data-variant="ghost"
          aria-label="Prethodni datum" [attr.aria-disabled]="index() === 0" (click)="step(-1)">
          <svg class="noro-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="m10 3-5 5 5 5"/></svg>
        </button>
        <div>
          <input type="range" class="noro-slider" #slider aria-label="Datum pregleda"
            min="0" [max]="days().length - 1" [value]="index()" [style.--noro-slider-value]="index() / (days().length - 1)"
            [attr.aria-valuetext]="days()[index()] | day" (input)="index.set(slider.valueAsNumber)">
          <div class="dates noro-caption">
            @for (day of days(); track day) {
              <button type="button" [style.--position]="$index / ($count - 1)" [attr.aria-pressed]="$index === index()" [class.event]="parcelDays().has(day)"
                [attr.aria-label]="(day | day) + (parcelDays().has(day) ? ', upozorenje na izabranoj parceli' : '')"
                (click)="index.set($index)">{{ ticks()[$index] }}</button>
            }
          </div>
        </div>
        <button class="noro-button step" type="button" data-icon-only data-variant="ghost"
          aria-label="Sledeći datum" [attr.aria-disabled]="index() === days().length - 1" (click)="step(1)">
          <svg class="noro-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5"/></svg>
        </button>
      </div>
    </div>
  `,
  styles: `
    :host { container-type: inline-size; border-block-start: 1px solid var(--noro-divider); }
    .timeline { padding: var(--noro-gap-control) var(--noro-gap-stack); font: var(--noro-label); }
    .track {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      align-items: start;
      gap: var(--noro-gap-inline);
      margin-block-start: var(--noro-gap-tight);
    }
    output { font-variant-numeric: tabular-nums; }
    .latest { margin-inline-start: auto; }
    .dates .event::before {
      content: '';
      position: absolute;
      inset-inline-start: 50%;
      translate: -50% 0;
      inset-block-start: calc(-1 * var(--noro-gap-inline));
      inline-size: var(--noro-progress-height);
      block-size: var(--noro-progress-height);
      background: var(--noro-warning);
      border-radius: var(--noro-pill-radius);
    }
    .dates { position: relative; block-size: var(--noro-target-size); }
    .dates button {
      position: absolute;
      inset-inline-start: calc(var(--noro-slider-thumb) / 2 + (100% - var(--noro-slider-thumb)) * var(--position));
      translate: -50% 0;
      background: transparent;
      border: 0;
      border-radius: var(--noro-control-radius);
      padding: 0;
      font: inherit;
      font-variant-numeric: tabular-nums;
      inline-size: calc(var(--noro-target-size) + 2 * var(--noro-gap-inline));
      block-size: var(--noro-target-size);
      color: var(--noro-text-muted);
      cursor: pointer;
      @media (hover: hover) and (pointer: fine) { &:hover { background: var(--noro-hover); color: var(--noro-text); } }
      &[aria-pressed=true] { background: var(--noro-selected); color: var(--noro-action); font-weight: 600; }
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
      .timeline { display: flex; align-items: center; gap: var(--noro-gap-inline); padding: var(--noro-gap-tight); }
      .track { flex: 1; margin: 0; grid-template-columns: auto minmax(0, 1fr) auto; }
      .step { display: inline-grid; }
      .dates, .latest, .noro-inline svg { display: none; }
    }
  `,
})
export class ParcelTimeline {
  readonly days = input.required<readonly string[]>();
  readonly parcelDays = input.required<ReadonlySet<string>>();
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
