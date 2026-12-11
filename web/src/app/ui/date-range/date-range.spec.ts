import { TestBed } from '@angular/core/testing';
import { DateRange } from './date-range';

describe('DateRange', () => {
  async function setup() {
    const fixture = TestBed.createComponent(DateRange);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const dialog = root.querySelector('dialog')!;
    dialog.showModal = () => { dialog.open = true; };
    dialog.close = () => { dialog.open = false; };
    const open = async () => {
      root.querySelector('button')!.click();
      await fixture.whenStable();
    };
    const fill = async (index: number, date: string) => {
      const field = dialog.querySelectorAll<HTMLInputElement>('input[type="date"]')[index];
      field.value = date;
      field.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    await open();
    return { fixture, dialog, open, fill, submit: dialog.querySelector<HTMLButtonElement>('[type="submit"]')! };
  }

  it('applies a single day and discards an unconfirmed edit on reopening', async () => {
    const { fixture, dialog, open, fill, submit } = await setup();
    expect(submit.disabled).toBe(true);
    await fill(0, '2024-02-29');
    submit.click();
    expect(fixture.componentInstance.value()).toEqual({ start: '2024-02-29', end: '2024-02-29' });
    await open();
    await fill(0, '2024-03-01');
    dialog.close();
    await open();
    expect(dialog.querySelector<HTMLInputElement>('[type="date"]')?.value).toBe('2024-02-29');
  });

  it('rejects missing and reversed dates and accepts an inclusive range', async () => {
    const { fixture, dialog, fill, submit } = await setup();
    dialog.querySelector<HTMLInputElement>('[value="range"]')!.click();
    await fixture.whenStable();
    await fill(0, '2026-11-29');
    expect(submit.disabled).toBe(true);
    await fill(1, '2026-11-28');
    expect(dialog.querySelector('[role="alert"]')).toBeTruthy();
    expect(submit.disabled).toBe(true);
    await fill(1, '2026-12-03');
    submit.click();
    expect(fixture.componentInstance.value()).toEqual({ start: '2026-11-29', end: '2026-12-03' });
  });
});
