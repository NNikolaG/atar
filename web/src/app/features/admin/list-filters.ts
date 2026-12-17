import { Component, input, output, signal } from '@angular/core';
import { form, FormField, maxLength } from '@angular/forms/signals';
import { Select } from '../../ui/select/select';
import { roles, sources, statuses } from './labels';

function options(all: string, labels: Record<string, string>) {
  return [{ value: '', label: all }, ...Object.entries(labels).map(([value, label]) => ({ value, label }))];
}

@Component({
  selector: 'noro-list-filters',
  imports: [Select, FormField],
  templateUrl: './list-filters.html',
  styleUrl: './content.scss',
})
export class ListFilters {
  readonly section = input.required<'users' | 'subscriptions' | 'audit-log'>();
  readonly apply = output<Record<string, string>>();
  private readonly initial = { q: '', sort: 'newest', source: '', status: '', role: '', suspended: '' };
  private readonly values = signal(this.initial);
  protected readonly fields = form(this.values, path => maxLength(path.q, 120));
  protected readonly sources = options('Svi izvori', sources);
  protected readonly statuses = options('Sva stanja', statuses);
  protected readonly roles = options('Sve uloge', roles);
  protected readonly states = [
    { value: '', label: 'Svi nalozi' },
    { value: 'false', label: 'Aktivni' },
    { value: 'true', label: 'Suspendovani' },
  ];
  protected readonly order = [
    { value: 'newest', label: 'Najnoviji prvo' },
    { value: 'oldest', label: 'Najstariji prvo' },
  ];
  protected readonly periods = [...this.order, { value: 'ends_at', label: 'Kraj perioda' }];

  protected search() {
    if (this.fields().invalid()) return;
    this.apply.emit({ ...this.values(), q: this.values().q.trim() });
  }

  protected clear() {
    this.values.set(this.initial);
    this.search();
  }
}
