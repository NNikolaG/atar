import { TestBed } from '@angular/core/testing';
import { Menu } from '@angular/aria/menu';
import { By } from '@angular/platform-browser';

import { ActionMenu } from './action-menu';

describe('ActionMenu', () => {
  it('names the trigger and forwards only a selected command', async () => {
    const fixture = TestBed.createComponent(ActionMenu);
    fixture.componentRef.setInput('label', 'Akcije parcele');
    fixture.componentRef.setInput('actions', [{ value: 'pin', label: 'Dodaj u omiljene' }]);
    const selected = vi.fn();
    fixture.componentInstance.selected.subscribe(selected);
    await fixture.whenStable();

    const trigger = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(trigger.getAttribute('aria-label')).toBe('Akcije parcele');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    const menu = fixture.debugElement.query(By.directive(Menu)).injector.get(Menu);
    menu.itemSelected.emit(undefined);
    expect(selected).not.toHaveBeenCalled();
    menu.itemSelected.emit('pin');
    expect(selected).toHaveBeenCalledExactlyOnceWith('pin');
  });
});
