import { Component, contentChild, ElementRef } from '@angular/core';
import { FormField } from '@angular/forms/signals';

import { PasswordReveal } from './password-reveal';

/**
 * Polje za lozinku sa dugmetom za prikaz. Polje ostaje u šablonu roditelja (zbog `[formField]`,
 * `id` i `autocomplete`), a komponenta mu dodaje dugme unutar okvira.
 *
 * ```html
 * <atar-password-field>
 *   <input id="password" class="atar-input" type="password" autocomplete="new-password" [formField]="form.password">
 * </atar-password-field>
 * ```
 */
@Component({
  selector: 'atar-password-field',
  imports: [PasswordReveal],
  template: `
    <ng-content select="input" />
    <button class="atar-button" data-icon-only data-variant="ghost" [atarPasswordReveal]="input().nativeElement">
      <svg class="atar-icon" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8Z"/><circle cx="8" cy="8" r="2"/>
      </svg>
    </button>
  `,
  styles: `
    :host { position: relative; display: block; }
    button {
      position: absolute;
      inset-block: 0;
      inset-inline-end: 0;
      min-block-size: 0;
      block-size: 100%;
      &[aria-pressed='true'] { color: var(--atar-text); }
    }
  `,
})
export class PasswordField {
  protected readonly input = contentChild.required(FormField, { read: ElementRef<HTMLInputElement> });
}
