import { Component, computed, signal } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';

import { DataTable, type TableColumn } from '../data-table/data-table';
import { DateRange, type DateRangeValue, formatDate } from '../date-range/date-range';
import { MultiSelect } from '../multi-select/multi-select';
import { Select } from '../select/select';

const changeLabels = {
  logging: 'Seča',
  clearing: 'Krčenje',
  fire: 'Požar',
} as const;

type ChangeType = keyof typeof changeLabels;

const sampleChanges = [
  { type: 'logging', location: 'Severni obod', date: '2026-12-08' },
  { type: 'clearing', location: 'Uz prilazni put', date: '2026-12-03' },
  { type: 'logging', location: 'Istočna padina', date: '2026-11-29' },
  { type: 'fire', location: 'Severni obod', date: '2026-11-20' },
  { type: 'clearing', location: 'Istočna padina', date: '2026-11-16' },
  { type: 'fire', location: 'Uz prilazni put', date: '2026-11-10' },
] as const;

@Component({
  selector: 'atar-change-filter',
  imports: [DataTable, DateRange, FormField, MultiSelect, Select],
  templateUrl: './change-filter.html',
  styleUrl: './change-filter.scss',
})
export class ChangeFilter {
  private readonly selected = signal<'all' | ChangeType>('all');

  protected readonly loading = form(signal(false));
  protected readonly filter = form(this.selected);
  protected readonly locations = form(signal<string[]>([]));
  protected readonly dates = signal<DateRangeValue | null>(null);
  protected readonly locationOptions = [...new Set(sampleChanges.map(change => change.location))]
    .map(location => ({ value: location, label: location }));
  protected readonly columns: TableColumn<typeof sampleChanges[number]>[] = [
    { label: 'Vrsta', text: change => changeLabels[change.type] },
    { label: 'Datum', text: change => formatDate(change.date), sortKey: change => change.date },
    { label: 'Lokacija', text: change => change.location },
  ];
  protected readonly options = [
    { value: 'all', label: 'Sve vrste' },
    ...Object.entries(changeLabels).map(([value, label]) => ({ value, label })),
  ];
  protected readonly results = computed(() => {
    const type = this.selected();
    const locations = this.locations().value();
    const dates = this.dates();
    return sampleChanges.filter(change =>
      (type === 'all' || change.type === type) &&
      (!locations.length || locations.includes(change.location)) &&
      (!dates || (change.date >= dates.start && change.date <= dates.end))
    );
  });
}
