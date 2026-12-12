import { Combobox, ComboboxPopup, ComboboxWidget } from '@angular/aria/combobox';
import { Listbox, Option } from '@angular/aria/listbox';
import {
  afterRenderEffect, Component, computed, ElementRef, input, output, signal, viewChild,
} from '@angular/core';
import { Icon } from '../icon';
import { searchMatcher } from '../normalize-search';
import { isModifierShortcut, modifierLabel } from '../shortcut';

export interface Command {
  readonly value: string;
  readonly label: string;
  readonly detail?: string;
  /** Naslov grupe; komande bez grupe prikazuju se bez naslova. */
  readonly group?: string;
  /** SVG putanja ikone u okviru 16 × 16. */
  readonly icon?: string;
}

export interface CommandGroup {
  readonly name: string;
  readonly commands: readonly Command[];
}

/** Grupiše komande redom prvog pojavljivanja grupe, bez menjanja redosleda unutar grupe. */
export function groupCommands(commands: readonly Command[]): CommandGroup[] {
  const groups = new Map<string, Command[]>();
  for (const command of commands) {
    const name = command.group ?? '';
    const items = groups.get(name);
    if (items) items.push(command);
    else groups.set(name, [command]);
  }
  return Array.from(groups, ([name, items]) => ({ name, commands: items }));
}

@Component({
  selector: 'noro-command-palette',
  imports: [Icon, Combobox, ComboboxPopup, ComboboxWidget, Listbox, Option],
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
  protected readonly shortcutLabel = modifierLabel() + 'K';
  protected readonly matches = computed(() => {
    const matches = searchMatcher(this.query());
    return this.commands().filter(({ label, detail }) => matches(detail ? label + ' ' + detail : label));
  });
  protected readonly groups = computed(() => groupCommands(this.matches()));

  constructor() {
    afterRenderEffect(() => this.list()?.scrollActiveItemIntoView({ block: 'nearest' }));
  }

  protected shortcut(event: KeyboardEvent) {
    if (!isModifierShortcut(event, 'k')) return;

    const dialog = this.dialog().nativeElement;
    const modal = dialog.ownerDocument.querySelector('dialog[open]');
    if (modal && modal !== dialog) return;
    event.preventDefault();
    if (event.repeat) return;
    if (dialog.open) dialog.close();
    else this.open();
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
