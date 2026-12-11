import type { FieldTree, ValidationError } from '@angular/forms/signals';

import { ApiError } from '../../core/http/problem';

/** Fokus na prvo polje sa greškom, da korisnik tastature ne traži šta je pogrešno. */
export function focusFirstError(form: FieldTree<unknown>) {
  form().errorSummary()[0]?.fieldTree().focusBoundControl();
}

/**
 * Poruke API-ja po polju (`validation-failed`) kao greške polja obrasca. Ostale greške je već
 * prikazao problemInterceptor, pa obrazac za njih ne radi ništa.
 */
export function fieldErrors(
  error: unknown,
  fields: Readonly<Record<string, FieldTree<unknown>>>,
): ValidationError.WithOptionalFieldTree[] | undefined {
  if (!(error instanceof ApiError && error.is('validation-failed'))) return undefined;
  return Object.entries(error.problem.errors ?? {}).flatMap(([name, messages]) =>
    messages.map(message => ({ kind: 'server', message, fieldTree: fields[name] })));
}
