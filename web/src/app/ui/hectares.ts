import { Pipe, PipeTransform } from '@angular/core';

const regular = new Intl.NumberFormat('sr-Latn', { maximumFractionDigits: 2 });
const precise = new Intl.NumberFormat('sr-Latn', { maximumFractionDigits: 4 });

/** Površina u hektarima, sa nedeljivim razmakom pred jedinicom. Male površine dobijaju četiri decimale. */
export function formatHectares(value: number) {
  return (value < 0.1 ? precise : regular).format(value) + ' ha';
}

@Pipe({ name: 'hectares' })
export class HectaresPipe implements PipeTransform {
  transform(value: number) {
    return formatHectares(value);
  }
}
