import { Component, computed, input, linkedSignal, signal } from '@angular/core';

import { Pagination } from '../pagination/pagination';

export interface TableColumn<T> {
  readonly label: string;
  readonly sortKey?: (row: T) => string;
  readonly text: (row: T) => string;
}

@Component({
  selector: 'atar-data-table',
  imports: [Pagination],
  templateUrl: './data-table.html',
  styleUrl: './data-table.scss',
})
export class DataTable<T> {
  readonly label = input.required<string>();
  readonly columns = input.required<readonly TableColumn<T>[]>();
  readonly rows = input.required<readonly T[]>();
  readonly pageSize = input(0);
  readonly loading = input(false);
  private readonly collator = new Intl.Collator('sr-Latn', { numeric: true });
  protected readonly sort = signal<{ column: TableColumn<T>; direction: 'ascending' | 'descending' } | null>(null);

  protected readonly ordered = computed(() => {
    const sort = this.sort();
    if (!sort || !this.columns().includes(sort.column)) return this.rows();
    const factor = sort.direction === 'ascending' ? 1 : -1;
    const key = sort.column.sortKey ?? sort.column.text;
    return [...this.rows()].sort((a, b) => factor * this.collator.compare(key(a), key(b)));
  });

  protected readonly pages = computed(() =>
    this.pageSize() > 0 ? Math.ceil(this.rows().length / this.pageSize()) : 1
  );
  protected readonly page = linkedSignal({
    source: () => [this.ordered(), this.pageSize()],
    computation: () => 1,
  });
  protected readonly visibleRows = computed(() => {
    const size = this.pageSize();
    const start = (this.page() - 1) * size;
    return size > 0 ? this.ordered().slice(start, start + size) : this.ordered();
  });

  protected sortBy(column: TableColumn<T>) {
    const current = this.sort();
    const descending = current?.column === column && current.direction === 'ascending';
    this.sort.set({ column, direction: descending ? 'descending' : 'ascending' });
  }
}
