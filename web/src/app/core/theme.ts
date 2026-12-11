import { DOCUMENT, inject, Service, signal } from '@angular/core';

const modes = ['system', 'light', 'dark'] as const;
export type ThemeMode = (typeof modes)[number];

/** Isti ključ čita skript u index.html pre pokretanja aplikacije. */
const storageKey = 'atar-theme';

const labels: Record<ThemeMode, string> = { system: 'Sistemska', light: 'Svetla', dark: 'Tamna' };

function isThemeMode(value: string | undefined): value is ThemeMode {
  return modes.includes(value as ThemeMode);
}

@Service()
export class Theme {
  private readonly document = inject(DOCUMENT);
  private readonly root = this.document.documentElement;
  private readonly initial = this.root.dataset['theme'];
  readonly value = signal<ThemeMode>(isThemeMode(this.initial) ? this.initial : 'system');
  readonly options = modes.map(value => ({ value, label: labels[value] }));

  change(value: string) {
    if (!isThemeMode(value)) return;
    this.value.set(value);
    if (value === 'system') delete this.root.dataset['theme'];
    else this.root.dataset['theme'] = value;
    try {
      this.document.defaultView?.localStorage.setItem(storageKey, value);
    } catch {
      // Privatni režim ili isključeno skladište: tema važi do zatvaranja stranice.
    }
  }
}
