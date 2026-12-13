import { Component, contentChild, ElementRef } from '@angular/core';
import { FormField } from '@angular/forms/signals';

import { PasswordReveal } from './password-reveal';
import { Icon } from './icon';

/**
 * Polje za lozinku sa dugmetom za prikaz. Polje ostaje u šablonu roditelja (zbog `[formField]`,
 * `id` i `autocomplete`), a komponenta mu dodaje dugme unutar okvira.
 *
 * ```html
 * <noro-password-field>
 *   <input id="password" class="noro-input" type="password" autocomplete="new-password" [formField]="form.password">
 * </noro-password-field>
 * ```
 */
@Component({
  selector: 'noro-password-field',
  imports: [Icon, PasswordReveal],
  template: `
    <ng-content select="input" />
    <button class="noro-button" data-icon-only data-variant="ghost" [noroPasswordReveal]="input().nativeElement">
      <noro-icon name="eye" />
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
      &[aria-pressed='true'] { color: var(--noro-text); }
    }
  `,
})
export class PasswordField {
  protected readonly input = contentChild.required(FormField, { read: ElementRef<HTMLInputElement> });
}
