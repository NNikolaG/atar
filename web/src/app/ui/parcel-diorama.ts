import { Component, signal } from '@angular/core';

@Component({
  selector: 'noro-parcel-diorama',
  template: `
    <figure>
      @for (slide of [current()]; track slide.src) {
        <img [src]="slide.src" width="780" height="470" alt="" aria-hidden="true" animate.enter="enter">
      }
      <figcaption aria-live="polite" aria-atomic="true">
        <strong>{{ current().title }}</strong>
        {{ current().description }}
      </figcaption>
    </figure>
    <div class="noro-segments" role="radiogroup" aria-label="Primer promene na parceli">
      @for (example of examples; track example.src) {
        <label>
          <input type="radio" name="parcel-example" [checked]="current() === example"
            (change)="current.set(example)">
          {{ example.label }}
        </label>
      }
    </div>
  `,
  styles: `
    :host { display: grid; justify-items: center; gap: var(--noro-gap-stack); }
    figure { margin: 0; width: 100%; }
    img { display: block; width: 100%; height: auto; }
    @media (prefers-reduced-motion: no-preference) {
      .enter { animation: reveal var(--noro-motion-panel); }
    }
    @keyframes reveal { from { opacity: 0; } }
    figcaption { text-align: center; font: var(--noro-body); color: var(--noro-text-muted); }
    strong { display: block; font: var(--noro-panel-title); color: var(--noro-text); }
    .noro-segments { inline-size: min(100% - 2 * var(--noro-gap-stack), var(--noro-account-width)); }
  `,
})
export class ParcelDiorama {
  protected readonly examples = [
    { label: 'Šuma', src: '/dioramas/forest.svg', title: 'Seča u šumi',
      description: 'Šrafura pokazuje gde su stabla posečena.' },
    { label: 'Njiva', src: '/dioramas/field.svg', title: 'Požar na njivi',
      description: 'Šrafura pokazuje gde je strnište izgorelo.' },
    { label: 'Livada', src: '/dioramas/river.svg', title: 'Poplava na livadi',
      description: 'Šrafura pokazuje dokle se reka izlila.' },
  ];
  protected readonly current = signal(this.examples[0]!);
}
