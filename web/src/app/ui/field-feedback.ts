import { computed, Directive, inject, input } from '@angular/core';
import { FormField } from '@angular/forms/signals';

let nextId = 0;

/**
 * Pristupačno stanje polja Signal Forms: grešku prikazuje tek kad korisnik napusti polje ili
 * pokuša slanje, postavlja `aria-invalid` i vezuje poruku (i uputstvo) preko `aria-describedby`.
 *
 * ```html
 * <input class="atar-input" [formField]="form.email" #email="atarField">
 * <span class="atar-field-error" [id]="email.errorId">{{ email.message() }}</span>
 * ```
 */
@Directive({
  selector: 'input[formField], textarea[formField], select[formField]',
  exportAs: 'atarField',
  host: {
    '[attr.aria-invalid]': 'shown()',
    '[attr.aria-describedby]': 'describedBy()',
  },
})
export class FieldFeedback {
  private readonly field = inject(FormField);
  readonly errorId = `atar-field-error-${nextId++}`;
  /** Id stalnog uputstva uz polje (npr. pravila za lozinku). */
  readonly hint = input<string | null>(null, { alias: 'atarFieldHint' });

  protected readonly shown = computed(() => {
    const state = this.field.state();
    return state.touched() && state.invalid();
  });
  readonly message = computed(() => (this.shown() ? this.field.state().errors()[0]?.message ?? '' : ''));
  protected readonly describedBy = computed(() => [this.errorId, this.hint()].filter(Boolean).join(' '));
}
