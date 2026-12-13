import { afterNextRender, Component, computed, inject, Injector, model, signal } from '@angular/core';
import { form, FormField, required } from '@angular/forms/signals';
import { Icon } from '../icon';

export interface DateRangeValue {
  start: string;
  end: string;
}

export function formatDate(value: string) {
  return value.split('-').reverse().join('.');
}

@Component({
  selector: 'noro-date-range',
  imports: [Icon, FormField],
  templateUrl: './date-range.html',
  styleUrl: './date-range.scss',
})
export class DateRange {
  private static nextId = 0;
  protected readonly errorId = `noro-date-order-${DateRange.nextId++}`;
  readonly value = model<DateRangeValue | null>(null);
  private readonly injector = inject(Injector);
  private readonly draft = signal({ mode: 'day', start: '', end: '' });
  protected readonly fields = form(this.draft, fields => {
    required(fields.start);
    required(fields.end, { when: context => context.valueOf(fields.mode) === 'range' });
  });
  protected readonly range = computed(() => this.draft().mode === 'range');
  protected readonly reversed = computed(() => {
    const { start, end } = this.draft();
    return this.range() && !!end && end < start;
  });
  protected readonly summary = computed(() => {
    const dates = this.value();
    if (!dates) return 'Svi datumi';
    if (dates.start === dates.end) return formatDate(dates.start);
    return formatDate(dates.start) + ' – ' + formatDate(dates.end);
  });

  protected open(dialog: HTMLDialogElement) {
    const dates = this.value();
    this.fields().reset({
      mode: dates && dates.start !== dates.end ? 'range' : 'day',
      start: dates?.start ?? '',
      end: dates?.end ?? '',
    });
    afterNextRender(() => dialog.showModal(), { injector: this.injector });
  }

  protected apply(dialog: HTMLDialogElement) {
    const { start, end } = this.draft();
    if (!start || (this.range() && !end) || this.reversed()) return;
    this.value.set({ start, end: this.range() ? end : start });
    dialog.close();
  }
}
