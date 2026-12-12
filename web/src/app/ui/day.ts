import { Pipe, PipeTransform } from '@angular/core';

const long = new Intl.DateTimeFormat('sr-Latn', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const short = new Intl.DateTimeFormat('sr-Latn', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const genitive = [
  'januara', 'februara', 'marta', 'aprila', 'maja', 'juna', 'jula', 'avgusta', 'septembra', 'oktobra', 'novembra', 'decembra',
];

export type DayStyle = 'long' | 'short' | 'until';

/**
 * Dan iz oblika YYYY-MM-DD: „21. oktobar”, „21. okt” ili „21. oktobra” (posle „do”).
 * Godina se dodaje samo kad nije tekuća.
 */
export function formatDay(value: string, style: DayStyle = 'long', today = new Date()) {
  const date = new Date(value.slice(0, 10) + 'T00:00:00Z');
  if (Number.isNaN(date.getTime())) return value;
  const year = date.getUTCFullYear() === today.getFullYear() ? '' : ` ${date.getUTCFullYear()}.`;
  if (style === 'until') return `${date.getUTCDate()}. ${genitive[date.getUTCMonth()]}${year}`;
  return (style === 'short' ? short : long).format(date) + year;
}

const monthShort = new Intl.DateTimeFormat('sr-Latn', { month: 'short', timeZone: 'UTC' });

/**
 * Kratke oznake za niz dana (rastuće): broj dana dok su svi u istom mesecu; inače oznaka kaže šta se
 * promenilo u odnosu na prethodni dan (godina, pa mesec), a ostali dani dobijaju broj.
 */
export function dayTicks(days: readonly string[], today = new Date()): string[] {
  const dates = days.map(value => new Date(value.slice(0, 10) + 'T00:00:00Z'));
  const year = (date: Date) => date.getUTCFullYear();
  const month = (date: Date) => year(date) * 12 + date.getUTCMonth();
  if (dates.every(date => month(date) === month(dates[0]))) return dates.map(date => String(date.getUTCDate()));
  const thisYear = dates.every(date => year(date) === today.getFullYear());
  return dates.map((date, i) => {
    const previous = dates[i - 1];
    if (!previous || year(date) !== year(previous)) return thisYear ? monthShort.format(date) : String(year(date));
    return month(date) !== month(previous) ? monthShort.format(date) : String(date.getUTCDate());
  });
}

@Pipe({ name: 'day' })
export class DayPipe implements PipeTransform {
  transform(value: string, style: DayStyle = 'long') {
    return formatDay(value, style);
  }
}
