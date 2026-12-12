import { Component, inject, output, signal } from '@angular/core';
import { form, FormField, FormRoot, required } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';

import { AuthApi } from '../../core/auth/auth-api';
import { FieldFeedback } from '../../ui/field-feedback';
import { PasswordField } from '../../ui/password-field';
import { fieldErrors, focusFirstError } from './account-form';
import { passwordRules } from './password-rules';

const empty = { current_password: '', password: '', sign_out_other_sessions: true };

@Component({
  selector: 'atar-password-form',
  imports: [FormField, FormRoot, FieldFeedback, PasswordField],
  template: `
    <header>
      <h2 id="password-title">Lozinka</h2>
    </header>
    <form [formRoot]="form" aria-labelledby="password-title">
      <div class="atar-field">
        <label for="current-password">Trenutna lozinka</label>
        <atar-password-field>
          <input id="current-password" class="atar-input" type="password" autocomplete="current-password"
            [formField]="form.current_password" #current="atarField">
        </atar-password-field>
        <span class="atar-field-error" [id]="current.errorId">{{ current.message() }}</span>
      </div>
      <div class="atar-field">
        <label for="new-password">Nova lozinka</label>
        <atar-password-field>
          <input id="new-password" class="atar-input" type="password" autocomplete="new-password"
            [formField]="form.password" #password="atarField" atarFieldHint="new-password-hint">
        </atar-password-field>
        <span class="atar-field-error" [id]="password.errorId">{{ password.message() }}</span>
        <span class="hint" id="new-password-hint">Bar 8 znakova. Može i rečenica, sa razmacima.</span>
      </div>
      <label class="atar-check">
        <input type="checkbox" [formField]="form.sign_out_other_sessions">
        Odjavi me sa ostalih uređaja
      </label>
      <div class="actions">
        <button class="atar-button" type="submit" [attr.aria-disabled]="form().submitting()">
          {{ form().submitting() ? 'Čuvanje…' : 'Promeni lozinku' }}
        </button>
      </div>
    </form>
  `,
  styleUrl: './settings.scss',
})
export class PasswordForm {
  private readonly api = inject(AuthApi);
  private readonly model = signal({ ...empty });
  /** Lozinka je promenjena; lista uređaja možda više nije tačna. */
  readonly changed = output();

  protected readonly form = form(
    this.model,
    path => {
      required(path.current_password, { message: 'Unesi trenutnu lozinku.' });
      passwordRules(path.password);
    },
    {
      submission: {
        action: async field => {
          try {
            await firstValueFrom(this.api.changePassword(field().value()));
            this.model.set({ ...empty });
            field().reset();
            this.changed.emit();
            return undefined;
          } catch (error) {
            return fieldErrors(error, { current_password: field.current_password, password: field.password });
          } finally {
            setTimeout(() => focusFirstError(field));
          }
        },
        onInvalid: focusFirstError,
      },
    },
  );
}
