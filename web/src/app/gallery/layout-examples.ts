import { Toolbar, ToolbarWidget } from '@angular/aria/toolbar';
import { Component, input, signal } from '@angular/core';

import { SplitPanel } from '../ui/split-panel/split-panel';

@Component({
  selector: 'atar-layout-examples',
  imports: [SplitPanel, Toolbar, ToolbarWidget],
  templateUrl: './layout-examples.html',
  styles: `
    :host { display: grid; gap: var(--atar-gap-stack); grid-template-columns: minmax(0, 1fr); }
    .atar-list-item span { margin-inline-start: auto; }
    .entry { padding: var(--atar-gap-control); }
    output { font-variant-numeric: tabular-nums; color: var(--atar-text-muted); }
  `,
})
export class LayoutExamples {
  readonly id = input.required<string>();
  protected readonly locations = ['Severni obod', 'Uz prilazni put', 'Istočna padina'];
  protected readonly dates = [21, 18, 15, 12, 9, 6, 3];
  protected readonly selected = signal([this.locations[0]]);
  protected readonly compact = signal(false);
  protected readonly position = signal(50);
  protected readonly zoom = signal(100);
  protected readonly increase = (value: number) => Math.min(200, value + 25);
  protected readonly decrease = (value: number) => Math.max(25, value - 25);

  protected toggle(name: string) {
    this.selected.update(items => items.includes(name) ? items.filter(item => item !== name) : [...items, name]);
  }
}
