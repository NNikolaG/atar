import { TestBed } from '@angular/core/testing';
import { SplitPanel } from './split-panel';

describe('SplitPanel', () => {
  it('keeps keyboard resizing and the accessible value within bounds', async () => {
    const fixture = TestBed.createComponent(SplitPanel);
    fixture.componentRef.setInput('label', 'Širina');
    await fixture.whenStable();
    const handle: HTMLElement = fixture.nativeElement.querySelector('[role=separator]');
    for (const [key, expected] of [['ArrowRight', 55], ['Home', 20], ['ArrowLeft', 20], ['End', 80], ['ArrowRight', 80]] as const) {
      handle.dispatchEvent(new KeyboardEvent('keydown', { key }));
      await fixture.whenStable();
      expect(fixture.componentInstance.position()).toBe(expected);
      expect(handle.getAttribute('aria-valuenow')).toBe(String(expected));
    }
  });
});
