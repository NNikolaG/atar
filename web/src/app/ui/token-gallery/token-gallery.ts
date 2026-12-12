import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';

import { normalizeSearch } from '../normalize-search';
import { Tooltip } from '../tooltip/tooltip';

@Component({
  imports: [FormField, Tooltip],
  selector: 'atar-token-gallery',
  templateUrl: './token-gallery.html',
  styleUrl: './token-gallery.scss',
})
export class TokenGallery {
  private readonly groups = [
    {
      title: 'Semantičke boje',
      kind: 'color',
      samples: [
        { label: 'Pozadina', token: '--atar-canvas' },
        { label: 'Površina', token: '--atar-surface' },
        { label: 'Podaci uz naslov reda', token: '--atar-metadata' },
        { label: 'Tanki razdelnik', token: '--atar-hairline' },
        { label: 'Razdelnik', token: '--atar-divider' },
        { label: 'Ivica kontrole', token: '--atar-outline' },
        { label: 'Ivica pri prelasku pokazivačem', token: '--atar-outline-hover' },
        { label: 'Tekst', token: '--atar-text' },
        { label: 'Pomoćni tekst', token: '--atar-text-muted' },
        { label: 'Primarna akcija', token: '--atar-action' },
        { label: 'Fokus', token: '--atar-focus' },
        { label: 'Uspeh', token: '--atar-success' },
        { label: 'Pozadina uspešne oznake', token: '--atar-success-surface' },
        { label: 'Učitavanje', token: '--atar-skeleton' },
        { label: 'Pozadina prekidača', token: '--atar-switch-track' },
        { label: 'Klizač prekidača', token: '--atar-switch-thumb' },
        { label: 'Pozadina opisa', token: '--atar-tooltip-surface' },
        { label: 'Tekst opisa', token: '--atar-tooltip-text' },
        { label: 'Upozorenje', token: '--atar-warning' },
        { label: 'Izabrana stavka', token: '--atar-row-selected' },
        { label: 'Greška', token: '--atar-error' },
        { label: 'Prelazak pokazivačem', token: '--atar-hover' },
        { label: 'Pozadina segmenata', token: '--atar-segment-track' },
        { label: 'Izabrani segment', token: '--atar-segment-selected' },
        { label: 'Podloga napretka', token: '--atar-progress-track' },
        { label: 'Ispuna napretka', token: '--atar-progress-fill' },
        { label: 'Zaglavlje tabele', token: '--atar-table-heading' },
        { label: 'Red pod pokazivačem', token: '--atar-table-row-hover' },
        { label: 'Pritisak', token: '--atar-pressed' },
        { label: 'Akcija pri prelasku', token: '--atar-action-hover' },
        { label: 'Pritisnuta akcija', token: '--atar-action-pressed' },
        { label: 'Tekst na akciji', token: '--atar-on-action' },
        { label: 'Zatamnjenje', token: '--atar-overlay' },
      ],
    },
    {
      title: 'Tipografija',
      kind: 'type',
      samples: [
        { label: 'Naslov panela', token: '--atar-panel-title' },
        { label: 'Pomoćni tekst ispod naslova', token: '--atar-caption' },
        { label: 'Pregled parcele', token: '--atar-heading' },
        { label: 'Promena je zabeležena uz prilazni put.', token: '--atar-body' },
        { label: 'Praćenje aktivno', token: '--atar-badge' },
        { label: 'Naziv parcele', token: '--atar-label' },
        { label: 'var(--atar-surface)', token: '--atar-code' },
      ],
    },
    {
      title: 'Razmaci',
      kind: 'space',
      samples: [
        { label: 'Oznaka i polje', token: '--atar-gap-tight' },
        { label: 'Susedna dugmad', token: '--atar-gap-inline' },
        { label: 'Unutar kontrole', token: '--atar-gap-control' },
        { label: 'Redovi obrasca', token: '--atar-gap-stack' },
        { label: 'Unutar panela', token: '--atar-gap-panel' },
        { label: 'Između celina', token: '--atar-gap-section' },
      ],
    },
    {
      title: 'Veličine',
      kind: 'size',
      samples: [
        { label: 'Visina kontrole', token: '--atar-control-height' },
        { label: 'Zbijeni red', token: '--atar-compact-height' },
        { label: 'Ikonica', token: '--atar-icon-size' },
        { label: 'Cilj za dodir', token: '--atar-target-size' },
      ],
    },
    {
      title: 'Senke',
      kind: 'shadow',
      samples: [
        { label: 'Izdignuta površina', token: '--atar-popup-shadow' },
        { label: 'Segment i prečica', token: '--atar-segment-shadow' },
      ],
    },
    {
      title: 'Kretanje',
      kind: 'motion',
      samples: [
        { label: 'Pritisak', token: '--atar-motion-feedback' },
        { label: 'Otvaranje panela', token: '--atar-motion-panel' },
        { label: 'Obrada', token: '--atar-motion-spin' },
        { label: 'Napredak', token: '--atar-motion-progress' },
      ],
    },
    {
      title: 'Radijusi',
      kind: 'radius',
      samples: [
        { label: 'Kontrola', token: '--atar-control-radius' },
        { label: 'Oznaka i prekidač', token: '--atar-pill-radius' },
        { label: 'Panel', token: '--atar-panel-radius' },
      ],
    },
  ] as const;

  private readonly query = signal('');
  protected readonly search = form(this.query);
  protected readonly results = computed(() => {
    const term = normalizeSearch(this.query());
    return this.groups.map(group => ({
      ...group,
      samples: group.samples.filter(sample =>
        normalizeSearch(`${group.title} ${sample.label} var(${sample.token})`).includes(term)
      ),
    })).filter(group => group.samples.length);
  });
  protected readonly count = computed(() =>
    this.results().reduce((sum, group) => sum + group.samples.length, 0)
  );

  private readonly destroyRef = inject(DestroyRef);
  private request = 0;
  private timer?: ReturnType<typeof setTimeout>;
  protected readonly copied = signal('');
  protected readonly failed = signal('');

  constructor() {
    this.destroyRef.onDestroy(() => clearTimeout(this.timer));
  }

  protected clearFeedback() {
    this.request++;
    clearTimeout(this.timer);
    this.copied.set('');
    this.failed.set('');
  }

  protected async copy(token: string) {
    this.clearFeedback();
    const request = this.request;
    try {
      await navigator.clipboard.writeText(`var(${token})`);
    } catch {
      if (request === this.request) this.failed.set(token);
      return;
    }
    if (request !== this.request || this.destroyRef.destroyed) return;
    this.copied.set(token);
    this.timer = setTimeout(() => this.copied.set(''), 2000);
  }
}
