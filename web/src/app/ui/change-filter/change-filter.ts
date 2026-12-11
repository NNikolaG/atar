import { Component, computed, signal } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';

import { Select } from '../select/select';

const changeLabels = {
  logging: 'Seča',
  clearing: 'Krčenje',
  fire: 'Požar',
} as const;

type ChangeType = keyof typeof changeLabels;

const sampleChanges = [
  { type: 'logging', location: 'Severni obod' },
  { type: 'clearing', location: 'Uz prilazni put' },
  { type: 'logging', location: 'Istočna padina' },
] as const;

@Component({
  selector: 'atar-change-filter',
  imports: [FormField, Select],
  templateUrl: './change-filter.html',
  styleUrl: './change-filter.scss',
})
export class ChangeFilter {
  private readonly selected = signal<'all' | ChangeType>('all');

  protected readonly filter = form(this.selected);
  protected readonly labels = changeLabels;
  protected readonly options = [
    { value: 'all', label: 'Sve vrste' },
    ...Object.entries(changeLabels).map(([value, label]) => ({ value, label })),
  ];
  protected readonly results = computed(() => {
    const type = this.selected();
    return type === 'all' ? sampleChanges : sampleChanges.filter(change => change.type === type);
  });
}
