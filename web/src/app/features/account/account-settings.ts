import { Component, viewChild } from '@angular/core';

import { DeleteAccountForm } from './delete-account-form';
import { EmailForm } from './email-form';
import { PasswordForm } from './password-form';
import { ProfileForm } from './profile-form';
import { SessionList } from './session-list';

/** Nalog prijavljenog korisnika: ime i email, lozinka i uređaji na kojima je prijavljen, i brisanje naloga. */
@Component({
  selector: 'noro-account-settings',
  imports: [ProfileForm, EmailForm, PasswordForm, SessionList, DeleteAccountForm],
  template: `
    <noro-profile-form />
    <noro-email-form />
    <noro-password-form (changed)="sessions().reload()" />
    <noro-session-list />
    <noro-delete-account-form />
  `,
  styles: `
    :host { display: grid; }
    :host > * + * { border-block-start: 1px solid var(--noro-divider); }
  `,
})
export class AccountSettings {
  protected readonly sessions = viewChild.required(SessionList);
}
