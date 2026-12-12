import { Component, viewChild } from '@angular/core';

import { PasswordForm } from './password-form';
import { ProfileForm } from './profile-form';
import { SessionList } from './session-list';

/** Nalog prijavljenog korisnika: ime i email, lozinka i uređaji na kojima je prijavljen. */
@Component({
  selector: 'noro-account-settings',
  imports: [ProfileForm, PasswordForm, SessionList],
  template: `
    <noro-profile-form />
    <noro-password-form (changed)="sessions().reload()" />
    <noro-session-list />
  `,
  styles: `
    :host { display: grid; }
    :host > * + * { border-block-start: 1px solid var(--noro-divider); }
  `,
})
export class AccountSettings {
  protected readonly sessions = viewChild.required(SessionList);
}
