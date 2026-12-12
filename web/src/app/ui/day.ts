import { Pipe, PipeTransform } from '@angular/core';

const long = new Intl.DateTimeFormat('sr-Latn', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const short = new Intl.DateTimeFormat('sr-Latn', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const genitive = [
  'januara', 'februara', 'marta', 'aprila', 'maja', 'juna', 'jula', 'avgusta', 'septembra', 'oktobra', 'novembra', 'decembra',
];

export type DayStyle = 'long' | 'short' | 'until' | 'number';

/**
 * Dan iz oblika YYYY-MM-DD: „21. oktobar”, „21. okt”, „21. oktobra” (posle „do”) ili samo „21”.
 * Godina se dodaje samo kad nije tekuća.
 */
export function formatDay(value: string, style: DayStyle = 'long', today = new Date()) {
  const date = new Date(value.slice(0, 10) + 'T00:00:00Z');
  if (Number.isNaN(date.getTime())) return value;
  const year = date.getUTCFullYear() === today.getFullYear() ? '' : ` ${date.getUTCFullYear()}.`;
  if (style === 'number') return String(date.getUTCDate());
  if (style === 'until') return `${date.getUTCDate()}. ${genitive[date.getUTCMonth()]}${year}`;
  return (style === 'short' ? short : long).format(date) + year;
}

@Pipe({ name: 'day' })
export class DayPipe implements PipeTransform {
  transform(value: string, style: DayStyle = 'long') {
    return formatDay(value, style);
  }
}
