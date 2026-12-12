import { Component, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { Auth } from './auth';
import { AuthApi } from './auth-api';

@Component({
  selector: 'noro-email-reminder',
  template: `
    @if (auth.user(); as user) {
      @if (!user.email_verified) {
        <p class="noro-caption">Za upozorenja emailom potvrdi adresu <strong>{{ user.email }}</strong>
          preko linka koji smo ti poslali.</p>
        <button type="button" class="noro-button" data-variant="ghost" [attr.aria-disabled]="sending()"
          (click)="resend()">{{ sending() ? 'Slanje…' : 'Pošalji link ponovo' }}</button>
      }
    }
  `,
  styles: `
    :host { display: grid; justify-items: start; gap: var(--noro-gap-tight); min-inline-size: 0; }
    :host:empty { display: none; }
    p { margin: 0; overflow-wrap: anywhere; }
    strong { font-weight: 600; }
    button { margin-inline-start: calc(-1 * var(--noro-control-padding)); color: var(--noro-action); }
  `,
})
export class EmailReminder {
  protected readonly auth = inject(Auth);
  private readonly api = inject(AuthApi);
  protected readonly sending = signal(false);

  protected async resend() {
    if (this.sending()) return;
    this.sending.set(true);
    try {
      await firstValueFrom(this.api.resendEmailVerification());
    } catch {
      // Ishod zahteva prikazuje problemInterceptor.
    } finally {
      this.sending.set(false);
    }
  }
}
