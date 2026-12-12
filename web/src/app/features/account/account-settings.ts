import { Component, viewChild } from '@angular/core';

import { PageToolbarContent } from '../../core/shell/page-toolbar';
import { PasswordForm } from './password-form';
import { ProfileForm } from './profile-form';
import { SessionList } from './session-list';

/** Nalog prijavljenog korisnika: ime i email, lozinka i uređaji na kojima je prijavljen. */
@Component({
  selector: 'atar-account-settings',
  imports: [PageToolbarContent, ProfileForm, PasswordForm, SessionList],
  template: `
    <ng-template atarPageToolbar><h1>Nalog</h1></ng-template>
    <atar-profile-form />
    <atar-password-form (changed)="sessions().reload()" />
    <atar-session-list />
  `,
  styles: `
    :host { display: grid; max-inline-size: var(--atar-settings-width); margin-inline: auto; }
    h1 { margin: 0; font: var(--atar-panel-title); }
  `,
})
export class AccountSettings {
  protected readonly sessions = viewChild.required(SessionList);
}
