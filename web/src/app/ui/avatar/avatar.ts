import { NgOptimizedImage } from '@angular/common';
import { Component, computed, input, linkedSignal } from '@angular/core';

@Component({
  selector: 'noro-avatar',
  imports: [NgOptimizedImage],
  host: { role: 'img', '[attr.aria-label]': 'name()' },
  template: `
    @if (image(); as url) {
      <img [ngSrc]="url" fill alt="" (error)="image.set(null)">
    } @else {
      {{ initials() }}
    }
  `,
  styles: `
    :host {
      position: relative;
      display: inline-grid;
      place-items: center;
      inline-size: var(--noro-control-height);
      aspect-ratio: 1;
      flex: none;
      overflow: hidden;
      border-radius: var(--noro-pill-radius);
      background: var(--noro-selected);
      color: var(--noro-action);
      font: var(--noro-badge);
    }
    img { object-fit: cover; }
  `,
})
export class Avatar {
  readonly name = input.required<string>();
  readonly src = input<string | null>(null);
  protected readonly image = linkedSignal(this.src);
  protected readonly initials = computed(() => {
    const words = this.name().trim().split(/\s+/);
    return (words[0].charAt(0) + (words.length > 1 ? words.at(-1)!.charAt(0) : '')).toLocaleUpperCase('sr-Latn');
  });
}
