import { Component, input, model, output } from '@angular/core';
import { Tooltip } from '../tooltip/tooltip';

@Component({
  selector: 'noro-change-control',
  imports: [Tooltip],
  host: { class: 'noro-surface', role: 'group', 'aria-label': 'Promena na izabranoj parceli' },
  template: `
    <button type="button" class="noro-button" data-variant="ghost"
      [noroTooltip]="'Uvećaj promenu · ' + summary()" (click)="inspect.emit()">
      <span aria-hidden="true"></span>{{ summary() }}
      <svg class="noro-icon" viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="6.5" cy="6.5" r="4.5"/><path d="M10 10l4 4M4.5 6.5h4M6.5 4.5v4"/>
      </svg>
    </button>
    <button type="button" class="noro-button" data-variant="ghost" data-icon-only [attr.aria-pressed]="visible()"
      noroTooltip="Prikaži promene" (click)="visible.set(!visible())">
      <svg class="noro-icon" viewBox="0 0 16 16" aria-hidden="true">
        @if (visible()) {
          <path d="M1 8Q8-2 15 8Q8 18 1 8Z"/><circle cx="8" cy="8" r="2"/>
        } @else {
          <path d="M2 2l12 12M1 8Q2 6 4 5M6 3.5Q11 2 15 8L13 10M1 8Q5 14 10 12"/>
        }
      </svg>
    </button>
  `,
  styles: `
    :host {
      position: absolute;
      inset-inline-start: 50%;
      translate: -50% 0;
      inset-block-end: var(--noro-gap-control);
      display: flex;
      align-items: center;
      box-shadow: var(--noro-segment-shadow);
    }
    button:first-child {
      display: flex;
      align-items: center;
      gap: var(--noro-gap-inline);
      font-variant-numeric: tabular-nums;
      color: var(--noro-text);
      white-space: nowrap;
    }
    button:last-child { box-shadow: -1px 0 var(--noro-divider); }
    span {
      inline-size: var(--noro-icon-size);
      block-size: var(--noro-gap-control);
      border: 1px solid var(--noro-warning);
      background: var(--noro-map-hatch);
    }
    @container (width < 35rem) {
      :host { inset-block-end: var(--noro-gap-section); }
    }
    @container (height < 15rem) and (width < 35rem) {
      :host { display: none; }
    }
  `,
})
export class ChangeControl {
  readonly summary = input.required<string>();
  readonly visible = model.required<boolean>();
  readonly inspect = output<void>();
}
