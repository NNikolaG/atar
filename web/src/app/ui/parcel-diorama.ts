import { Component, computed, DestroyRef, DOCUMENT, inject, signal } from '@angular/core';

import { Icon } from './icon';

@Component({
  selector: 'noro-parcel-diorama',
  imports: [Icon],
  templateUrl: './parcel-diorama.html',
  styleUrl: './parcel-diorama.scss',
  host: {
    role: 'region',
    'aria-label': 'Primeri upozorenja',
    '(document:visibilitychange)': 'hidden.set(document.hidden)',
  },
})
export class ParcelDiorama {
  protected readonly document = inject(DOCUMENT);
  protected readonly examples = [
    { label: 'Šuma', src: '/dioramas/forest.svg', title: 'Seča u šumi',
      description: 'Na istočnoj strani parcele nestao je deo krošnji. Na mapi vidiš tačno gde je nastala čistina.' },
    { label: 'Njiva', src: '/dioramas/field.svg', title: 'Požar na njivi',
      description: 'Na požnjevenom delu njive vidi se trag požara. Označeni deo pokazuje koliko je strništa izgorelo.' },
    { label: 'Livada', src: '/dioramas/river.svg', title: 'Poplava na livadi',
      description: 'Reka se izlila preko međe. Na mapi vidiš dokle je voda stigla i koji deo livade je pod vodom.' },
  ] as const;
  protected readonly index = signal(0);
  protected readonly current = computed(() => this.examples[this.index()]!);
  protected readonly hidden = signal(this.document.hidden);
  private readonly motion = this.document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)');
  protected readonly paused = signal(this.motion?.matches ?? false);

  constructor() {
    const reduce = () => {
      if (this.motion?.matches) this.paused.set(true);
    };
    this.motion?.addEventListener('change', reduce);
    inject(DestroyRef).onDestroy(() => this.motion?.removeEventListener('change', reduce));
  }

  protected select(index: number) {
    this.paused.set(true);
    this.index.set(index);
  }

  protected advance() {
    if (!this.paused() && !this.hidden()) {
      this.index.update(index => (index + 1) % this.examples.length);
    }
  }
}
