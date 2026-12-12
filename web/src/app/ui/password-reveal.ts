import { Directive, input, signal } from '@angular/core';

/**
 * Dugme koje privremeno prikazuje unetu lozinku. Pomaže kod dugih lozinki i fraza, a polje
 * se pri slanju obrasca ne menja: menja se samo `type` na istom elementu.
 *
 * ```html
 * <input #password type="password" ...>
 * <button type="button" class="noro-button" data-variant="ghost" [noroPasswordReveal]="password"></button>
 * ```
 */
@Directive({
  selector: 'button[noroPasswordReveal]',
  host: {
    type: 'button',
    '[attr.aria-pressed]': 'visible()',
    'aria-label': 'Prikaži lozinku',
    '(click)': 'toggle()',
  },
})
export class PasswordReveal {
  readonly input = input.required<HTMLInputElement>({ alias: 'noroPasswordReveal' });
  readonly visible = signal(false);

  protected toggle() {
    const visible = !this.visible();
    this.visible.set(visible);
    this.input().type = visible ? 'text' : 'password';
  }
}
