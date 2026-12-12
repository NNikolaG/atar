import { Component, input } from '@angular/core';

const paths = {
  download: 'M8 2v8M4.5 6.5 8 10l3.5-3.5M2 10.5V13a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-2.5',
  refresh: 'M13.5 6a5.75 5.75 0 1 0 0 4M13.5 2v4h-4',
  pause: 'M5.5 3.5v9m5-9v9',
  play: 'M4.5 3l8 5-8 5z',
  search: 'M11.5 6.75a4.75 4.75 0 1 1-9.5 0 4.75 4.75 0 0 1 9.5 0ZM10.25 10.25 14 14',
  checkedCircle: 'M14 8a6 6 0 1 1-12 0 6 6 0 0 1 12 0ZM5 8l2 2 4-4',
  warning: 'M14 8a6 6 0 1 1-12 0 6 6 0 0 1 12 0ZM8 5v3.5M8 11h.01',
  back: 'M14 8H2m5-5L2 8l5 5',
  next: 'm6 4 4 4-4 4',
  close: 'm4 4 8 8m0-8-8 8',
  list: 'M5.5 4H14M5.5 8H14M5.5 12H14M2 4h.25M2 8h.25M2 12h.25',
  leftPanel: 'M3.5 2h9a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM6 2v12',
  rightPanel: 'M3.5 2h9a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM10 2v12',
} as const;

/** Dekorativna ikona. Pristupačan naziv pripada kontroli koja je sadrži. */
@Component({
  selector: 'noro-icon',
  host: { class: 'noro-icon', 'aria-hidden': 'true' },
  template: '<svg viewBox="0 0 16 16" width="100%" height="100%"><path [attr.d]="paths[name()]"/></svg>',
  styles: ':host { display: inline-flex; }',
})
export class Icon {
  readonly name = input.required<keyof typeof paths>();
  protected readonly paths = paths;
}
