import { Combobox, ComboboxPopup, ComboboxWidget } from '@angular/aria/combobox';
import { Listbox, Option } from '@angular/aria/listbox';
import { afterRenderEffect, Component, computed, ElementRef, input, output, signal, viewChild } from '@angular/core';
import { normalizeSearch } from '../normalize-search';

export interface Command {
  readonly value: string;
  readonly label: string;
}

@Component({
  selector: 'atar-command-palette',
  imports: [Combobox, ComboboxPopup, ComboboxWidget, Listbox, Option],
  templateUrl: './command-palette.html',
  styleUrl: './command-palette.scss',
  host: { '(document:keydown)': 'shortcut($event)' },
})
export class CommandPalette {
  readonly commands = input.required<readonly Command[]>();
  readonly selected = output<string>();
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly list = viewChild(Listbox);
  protected readonly query = signal('');
  protected readonly matches = computed(() => {
    const term = normalizeSearch(this.query());
    return this.commands().filter(command => normalizeSearch(command.label).includes(term));
  });

  constructor() {
    afterRenderEffect(() => this.list()?.scrollActiveItemIntoView({ block: 'nearest' }));
  }

  protected shortcut(event: KeyboardEvent) {
    if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey ||
        !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;

    const dialog = this.dialog().nativeElement;
    if (dialog.ownerDocument.querySelector('dialog[open]')) return;
    event.preventDefault();
    this.open();
  }

  open() {
    this.query.set('');
    this.list()?.value.set([]);
    this.dialog().nativeElement.showModal();
  }

  protected choose(values: string[]) {
    if (!values.length || !this.dialog().nativeElement.open) return;
    this.dialog().nativeElement.close();
    this.selected.emit(values[0]);
  }
}
