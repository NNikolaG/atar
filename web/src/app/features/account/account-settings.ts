import { Component, viewChild } from '@angular/core';

import { PageToolbarContent } from '../../core/shell/page-toolbar';
import { PasswordForm } from './password-form';
import { ProfileForm } from './profile-form';
import { SessionList } from './session-list';

/** Nalog prijavljenog korisnika: ime i email, lozinka i uređaji na kojima je prijavljen. */
@Component({
  selector: 'noro-account-settings',
  imports: [PageToolbarContent, ProfileForm, PasswordForm, SessionList],
  template: `
    <ng-template noroPageToolbar><h1>Nalog</h1></ng-template>
    <noro-profile-form />
    <noro-password-form (changed)="sessions().reload()" />
    <noro-session-list />
  `,
  styles: `
    :host { display: grid; max-inline-size: var(--noro-settings-width); margin-inline: auto; }
    h1 { margin: 0; font: var(--noro-panel-title); }
  `,
})
export class AccountSettings {
  protected readonly sessions = viewChild.required(SessionList);
}
