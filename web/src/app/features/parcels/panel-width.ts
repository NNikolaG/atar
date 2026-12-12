import { computed, signal, type Signal } from '@angular/core';

export const panelDefault = 17;
export const panelMinimum = 16;
export const panelMaximum = 23;

export function panelWidth(key: string, limit: Signal<number>) {
  function read() {
    try {
      const saved = Number(localStorage.getItem(key));
      if (saved >= panelMinimum && saved <= panelMaximum) return saved;
    } catch {
      // Skladište nije dostupno u svakom režimu pregledača.
    }
    return panelDefault;
  }

  const preferred = signal(read());
  return {
    value: computed(() => Math.min(preferred(), limit())),
    change(width: number) {
      if (preferred() === width) return;
      preferred.set(width);
      try {
        localStorage.setItem(key, String(width));
      } catch {
        // Izbor ostaje lokalno u prikazu.
      }
    },
  };
}
