import { Component, input, model, output } from '@angular/core';
import { Tooltip } from '../tooltip/tooltip';
import { Icon } from '../icon';

@Component({
  selector: 'noro-change-control',
  imports: [Icon, Tooltip],
  host: { class: 'noro-surface', role: 'group', 'aria-label': 'Promena na izabranoj parceli' },
  template: `
    <button type="button" class="noro-button" data-variant="ghost"
      [noroTooltip]="'Uvećaj promenu · ' + summary()" (click)="inspect.emit()">
      <span aria-hidden="true"></span>{{ summary() }}
      <noro-icon name="zoomIn" />
    </button>
    <button type="button" class="noro-button" data-variant="ghost" data-icon-only [attr.aria-pressed]="visible()"
      noroTooltip="Prikaži promene" (click)="visible.set(!visible())">
      <noro-icon [name]="visible() ? 'eye' : 'eyeOff'" />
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
