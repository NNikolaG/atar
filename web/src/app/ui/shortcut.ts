import { DOCUMENT, inject } from '@angular/core';

/** Oznaka glavnog modifikatora za prikaz prečica: ⌘ na Apple uređajima, Ctrl na ostalim. */
export function modifierLabel(): string {
  const agent = inject(DOCUMENT).defaultView?.navigator.userAgent ?? '';
  return /Mac|iPhone|iPad/.test(agent) ? '⌘' : 'Ctrl ';
}

/** Da li je pritisnut glavni modifikator sa datim tasterom, bez Alt i Shift. */
export function isModifierShortcut(event: KeyboardEvent, key: string): boolean {
  return !event.defaultPrevented && !event.isComposing && !event.altKey && !event.shiftKey &&
    (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === key;
}
