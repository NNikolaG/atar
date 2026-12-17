import { Component, inject, signal } from '@angular/core';
import { email, form, FormField, FormRoot, required } from '@angular/forms/signals';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { Auth, safeNext } from '../../core/auth/auth';
import { Theme } from '../../core/theme';
import { Icon } from '../../ui/icon';
import { FieldFeedback } from '../../ui/field-feedback';
import { ParcelDiorama } from '../../ui/parcel-diorama';
import { PasswordField } from '../../ui/password-field';
import { fieldErrors, focusFirstError } from './account-form';

@Component({
  selector: 'noro-login',
  imports: [Icon, FormField, FormRoot, FieldFeedback, ParcelDiorama, PasswordField, RouterLink],
  templateUrl: './login.html',
  styleUrls: ['./account.scss', './login.scss'],
})
export class Login {
  protected readonly theme = inject(Theme);
  protected readonly themeIcons = { system: 'desktop', light: 'sun', dark: 'moon' } as const;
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
