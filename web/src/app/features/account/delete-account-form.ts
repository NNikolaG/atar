import { Component, inject, signal } from '@angular/core';
import { form, FormField, FormRoot, required } from '@angular/forms/signals';

import { Auth } from '../../core/auth/auth';
import { FieldFeedback } from '../../ui/field-feedback';
import { PasswordField } from '../../ui/password-field';
import { fieldErrors, focusFirstError } from './account-form';

/** Trajno brisanje naloga. Lozinka je potvrda da to traži vlasnik naloga. */
@Component({
  selector: 'noro-delete-account-form',
  imports: [FormField, FormRoot, FieldFeedback, PasswordField],
  template: `
    <header>
      <h2 id="delete-account-title">Brisanje naloga</h2>
    </header>
    <p class="noro-alert" data-tone="error" id="delete-account-warning">
      <strong>Brisanje se ne može opozvati.</strong>
      Nalog nestaje odmah, zajedno sa svim parcelama i upozorenjima, i odjavljuješ se sa svih uređaja.
    </p>
    <form [formRoot]="form" aria-labelledby="delete-account-title" aria-describedby="delete-account-warning">
      <div class="noro-field">
        <label for="delete-account-password">Lozinka</label>
        <noro-password-field>
          <input id="delete-account-password" class="noro-input" type="password" autocomplete="current-password"
            [formField]="form.password" #password="noroField">
        </noro-password-field>
        <span class="noro-field-error" [id]="password.errorId">{{ password.message() }}</span>
      </div>
      <div class="actions">
        <button class="noro-button" data-variant="danger" type="submit" aria-describedby="delete-account-warning" [attr.aria-disabled]="form().submitting()">
          {{ form().submitting() ? 'Brisanje…' : 'Trajno obriši nalog' }}
        </button>
      </div>
    </form>
  `,
  styleUrl: './settings.scss',
  styles: '.noro-alert { margin: 0; }',
})
export class DeleteAccountForm {
  private readonly auth = inject(Auth);
  private readonly model = signal({ password: '' });

  protected readonly form = form(
    this.model,
    path => required(path.password, { message: 'Unesi lozinku da potvrdiš brisanje.' }),
    {
      submission: {
        action: async field => {
          try {
            await this.auth.deleteAccount(field().value().password);
            return undefined;
          } catch (error) {
            setTimeout(() => focusFirstError(field));
            return fieldErrors(error, { password: field.password });
          }
        },
        onInvalid: focusFirstError,
      },
    },
  );
}
