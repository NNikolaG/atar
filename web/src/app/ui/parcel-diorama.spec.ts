import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';

import { ParcelDiorama } from './parcel-diorama';

it('prikazuje samo izabranu ilustraciju uz odgovarajući opis', async () => {
  const fixture = TestBed.createComponent(ParcelDiorama);
  await fixture.whenStable();
  const root: HTMLElement = fixture.nativeElement;
  const options = root.querySelectorAll('input');
  expect(options).toHaveLength(3);
  expect(options[0]?.checked).toBe(true);
  for (const [index, file, title] of [
    [0, 'forest', 'Seča u šumi'],
    [1, 'field', 'Požar na njivi'],
    [2, 'river', 'Poplava na livadi'],
    [0, 'forest', 'Seča u šumi'],
  ] as const) {
    options[index]!.click();
    await fixture.whenStable();
    expect(root.querySelectorAll('img')).toHaveLength(1);
    expect(root.querySelector('img')?.getAttribute('src')).toBe(`/dioramas/${file}.svg`);
    expect(root.querySelector('figcaption')?.textContent).toContain(title);
  }
});

it('po isteku indikatora kruži kroz primere i poštuje pauzu i ručni izbor', async () => {
  const fixture = TestBed.createComponent(ParcelDiorama);
  await fixture.whenStable();
  const root: HTMLElement = fixture.nativeElement;
  const toggle = root.querySelector('button')!;
  const finish = async () => {
    root.querySelector('.track i')!.dispatchEvent(new Event('animationend'));
    await fixture.whenStable();
  };
  if (toggle.getAttribute('aria-label')?.startsWith('Pokreni')) toggle.click();
  for (const file of ['field', 'river', 'forest']) {
    await finish();
    expect(root.querySelector('img')?.getAttribute('src')).toBe(`/dioramas/${file}.svg`);
  }
  toggle.click();
  await finish();
  expect(root.querySelector('img')?.getAttribute('src')).toBe('/dioramas/forest.svg');
  toggle.click();
  await finish();
  expect(root.querySelector('img')?.getAttribute('src')).toBe('/dioramas/field.svg');
  root.querySelectorAll('input')[2]!.click();
  await finish();
  expect(root.querySelector('img')?.getAttribute('src')).toBe('/dioramas/river.svg');
});
