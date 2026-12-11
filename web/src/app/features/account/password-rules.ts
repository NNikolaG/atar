import { required, type SchemaPath, validate } from '@angular/forms/signals';

/**
 * Pravila nove lozinke iz ugovora (NewPassword): 8 do 128 znakova, bez pravila sastava.
 * Listu čestih lozinki i poređenje sa imenom i emailom proverava API (greška stiže na polje).
 * Broje se znakovi kao na API-ju, ne UTF-16 jedinice (`minLength` bi emoji brojao dvaput).
 */
export function passwordRules(path: SchemaPath<string>) {
  required(path, { message: 'Unesi lozinku.' });
  validate(path, ({ value }) => {
    const length = Array.from(value()).length;
    if (length > 0 && length < 8) return { kind: 'minLength', message: 'Lozinka mora imati bar 8 znakova.' };
    if (length > 128) return { kind: 'maxLength', message: 'Lozinka može imati najviše 128 znakova.' };
    return undefined;
  });
}
