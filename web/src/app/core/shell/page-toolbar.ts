import { DestroyRef, Directive, inject, Service, signal, TemplateRef } from '@angular/core';

/** Mesto u zaglavlju aplikacije koje stranica može da popuni svojim kontrolama. */
@Service()
export class PageToolbar {
  readonly template = signal<TemplateRef<unknown> | null>(null);
}

/**
 * Sadržaj ovog šablona se prikazuje u zaglavlju aplikacije, pored dugmeta za navigaciju,
 * pa stranica nema svoj drugi red sa alatima (kao kod Linear-a i Notion-a).
 */
@Directive({ selector: 'ng-template[atarPageToolbar]' })
export class PageToolbarContent {
  constructor() {
    const toolbar = inject(PageToolbar);
    const template = inject(TemplateRef);
    toolbar.template.set(template);
    inject(DestroyRef).onDestroy(() => toolbar.template.update(current => (current === template ? null : current)));
  }
}
