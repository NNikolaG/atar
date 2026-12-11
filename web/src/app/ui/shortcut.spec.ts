import { isModifierShortcut } from './shortcut';

describe('isModifierShortcut', () => {
  const press = (init: KeyboardEventInit) => new KeyboardEvent('keydown', init);

  it('prihvata ⌘ i Ctrl sa traženim tasterom', () => {
    expect(isModifierShortcut(press({ key: 'K', metaKey: true }), 'k')).toBe(true);
    expect(isModifierShortcut(press({ key: '\\', ctrlKey: true }), '\\')).toBe(true);
  });

  it('odbija taster bez modifikatora ili sa Shift i Alt', () => {
    expect(isModifierShortcut(press({ key: 'k' }), 'k')).toBe(false);
    expect(isModifierShortcut(press({ key: 'k', metaKey: true, shiftKey: true }), 'k')).toBe(false);
    expect(isModifierShortcut(press({ key: 'k', ctrlKey: true, altKey: true }), 'k')).toBe(false);
  });
});
