import { Component, input, signal } from '@angular/core';

import { Avatar } from '../ui/avatar/avatar';
import { FilePicker } from '../ui/file-picker/file-picker';
import { Icon } from '../ui/icon';

@Component({
  selector: 'noro-control-examples',
  imports: [Icon, Avatar, FilePicker],
  templateUrl: './control-examples.html',
  styles: `
    :host { display: grid; gap: var(--noro-gap-stack); grid-template-columns: minmax(0, 1fr); }
    .noro-field, noro-file-picker { max-inline-size: var(--noro-dialog-width); }
    :host > button { justify-self: start; }
    output { color: var(--noro-text-muted); font-variant-numeric: tabular-nums; }
    .noro-button .noro-spinner { margin-inline-end: var(--noro-gap-tight); }
  `,
})
export class ControlExamples {
  readonly id = input.required<string>();
  readonly disabled = input(false);
  protected readonly options = ['Šuma', 'Aktivno', 'Oktobar'];
  protected readonly filters = signal(this.options);
  protected readonly value = signal(60);
  protected readonly busy = signal(true);
  protected readonly invalid = signal(true);
  protected readonly length = signal(0);
  protected readonly count = signal(0);
  protected readonly increment = (value: number) => value + 1;
  protected readonly empty = signal(true);
  protected readonly alerts = [
    { tone: 'info', title: 'Obrada je u toku', text: 'Novi snimak će se pojaviti u dnevniku parcele.' },
    { tone: 'success', title: 'Praćenje je uključeno', text: 'Obaveštenja stižu na tvoju e-adresu.' },
    { tone: 'warning', title: 'Oblaci zaklanjaju parcelu', text: 'Prikazan je poslednji vedar snimak.' },
    { tone: 'error', title: 'Snimak nije učitan', text: 'Proveri internet vezu i pokušaj ponovo.' },
  ];

  protected remove(name: string, group: HTMLElement, reset: HTMLButtonElement) {
    const index = this.filters().indexOf(name);
    const buttons = group.querySelectorAll('button');
    (buttons[index + 1] ?? buttons[index - 1] ?? reset).focus();
    this.filters.update(items => items.filter(item => item !== name));
  }
}
