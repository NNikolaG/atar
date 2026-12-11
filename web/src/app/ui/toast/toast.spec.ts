import { TestBed } from '@angular/core/testing';
import { Toast } from './toast';

describe('Toast', () => {
  afterEach(() => vi.useRealTimers());

  it('keeps the latest confirmation visible for its full duration', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(Toast);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const status = root.querySelector('[role="status"]')!;
    fixture.componentInstance.show('Prva poruka');
    fixture.detectChanges();
    expect(status.textContent).toContain('Prva poruka');

    vi.advanceTimersByTime(3000);
    fixture.componentInstance.show('Druga poruka');
    vi.advanceTimersByTime(1000);
    fixture.detectChanges();
    expect(status.textContent?.trim()).toBe('Druga poruka');

    vi.advanceTimersByTime(3000);
    fixture.detectChanges();
    expect(status.textContent).toBe('');
  });
});
