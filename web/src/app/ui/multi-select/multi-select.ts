import { Listbox, Option } from '@angular/aria/listbox';
import { Component, computed, input, model, output } from '@angular/core';
import type { FormValueControl } from '@angular/forms/signals';
import type { SelectOption } from '../select/select';

@Component({
  selector: 'atar-multi-select',
  imports: [Listbox, Option],
  templateUrl: './multi-select.html',
  styleUrls: ['../select/select.scss', './multi-select.scss'],
})
export class MultiSelect implements FormValueControl<string[]> {
  readonly label = input.required<string>();
  readonly options = input.required<readonly SelectOption[]>();
  readonly placeholder = input('Izaberite');
  readonly value = model<string[]>([]);
  readonly disabled = input(false);
  readonly touch = output<void>();

  protected leave(event: FocusEvent, panel: HTMLElement, trigger: HTMLButtonElement) {
    const next = event.relatedTarget;
    if (next instanceof Node && next !== trigger && !panel.contains(next)) panel.hidePopover();
  }

  protected readonly summary = computed(() => {
    const values = this.value();
    if (!values.length) return this.placeholder();
    if (values.length === 1) return this.options().find(item => item.value === values[0])?.label;
    return 'Izabrano: ' + values.length;
  });
}
