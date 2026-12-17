import { Component, inject, signal } from '@angular/core';
import { email, form, FormField, FormRoot, required } from '@angular/forms/signals';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { Auth, safeNext } from '../../core/auth/auth';
import { FieldFeedback } from '../../ui/field-feedback';
import { ParcelDiorama } from '../../ui/parcel-diorama';
import { PasswordField } from '../../ui/password-field';
import { fieldErrors, focusFirstError } from './account-form';

@Component({
  selector: 'noro-login',
  imports: [FormField, FormRoot, FieldFeedback, ParcelDiorama, PasswordField, RouterLink],
  templateUrl: './login.html',
  styleUrl: './account.scss',
  styles: `
    .credentials { display: grid; gap: var(--noro-gap-panel); }
    .examples {
      background: var(--noro-surface);
      border-radius: var(--noro-panel-radius);
      padding-block: var(--noro-gap-stack);
    }
    @media (min-width: 58rem) {
      :host { display: contents; }
      .credentials { grid-area: 3 / 1; }
      .examples { grid-area: 1 / 2 / 5; align-self: center; }
    }
    .loading { aspect-ratio: 780 / 470; padding-bottom: 7rem; box-sizing: content-box; }
  `,
})
export class Login {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly next = inject(ActivatedRoute).snapshot.queryParamMap.get('next');

  protected readonly form = form(
    signal({ email: '', password: '' }),
    path => {
      required(path.email, { message: 'Unesi email.' });
      email(path.email, { message: 'Unesi email u obliku ime@primer.rs.' });
      required(path.password, { message: 'Unesi lozinku.' });
    },
    {
      submission: {
        action: async field => {
          try {
            await this.auth.login(field().value());
            await this.router.navigateByUrl(safeNext(this.next));
            return undefined;
          } catch (error) {
            return fieldErrors(error, { email: field.email, password: field.password });
          } finally {
            // Greške servera forma upisuje tek kad akcija vrati rezultat.
            setTimeout(() => focusFirstError(field));
          }
        },
        onInvalid: focusFirstError,
      },
    },
  );
}
