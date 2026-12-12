import { Component, viewChild } from '@angular/core';

import { DeleteAccountForm } from './delete-account-form';
import { EmailForm } from './email-form';
import { ExportData } from './export-data';
import { PasswordForm } from './password-form';
import { ProfileForm } from './profile-form';
import { SessionList } from './session-list';

/** Nalog prijavljenog korisnika: ime i email, lozinka i uređaji na kojima je prijavljen, izvoz podataka i brisanje naloga. */
@Component({
  selector: 'noro-account-settings',
  imports: [ProfileForm, EmailForm, PasswordForm, SessionList, ExportData, DeleteAccountForm],
  template: `
    <noro-profile-form />
    <noro-email-form />
    <noro-password-form (changed)="sessions().reload()" />
    <noro-session-list />
    <noro-export-data />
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
