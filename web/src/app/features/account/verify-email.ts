import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { Auth, homeUrl } from '../../core/auth/auth';
import { AuthApi } from '../../core/auth/auth-api';
import { hasProblem } from '../../core/http/problem';

/**
 * Link iz emaila: `/verify-email?token=...`. Ne traži prijavu, jer se link često otvara na
 * drugom uređaju; poruku "Email je potvrđen" daje AuthApi.
 */
@Component({
  selector: 'atar-verify-email',
  imports: [RouterLink],
  template: `
    <header>
      <h1>Potvrda emaila</h1>
      @switch (state()) {
        @case ('pending') { <p role="status">Potvrđujemo email…</p> }
        @case ('invalid') {
          <p role="alert">Link je istekao ili je već iskorišćen.</p>
        }
        @case ('failed') { <p>Potvrda nije uspela. Otvori link ponovo.</p> }
      }
    </header>
    @if (state() === 'invalid') {
      @if (auth.signedIn()) {
        <button class="atar-button" data-variant="primary" type="button" (click)="resend()">Pošalji novi link</button>
      } @else {
        <p class="alt"><a routerLink="/login">Prijavi se</a> i zatraži novi link.</p>
      }
    }
  `,
  styleUrl: './account.scss',
})
export class VerifyEmail {
  protected readonly auth = inject(Auth);
  private readonly api = inject(AuthApi);
  private readonly router = inject(Router);
  private readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token');
  protected readonly state = signal<'pending' | 'invalid' | 'failed'>(this.token ? 'pending' : 'invalid');

  constructor() {
    // Ruta je javna, pa ponuda novog linka zavisi od toga da li je korisnik prijavljen.
    void this.auth.current();
    if (this.token) void this.verify(this.token);
  }

  private async verify(token: string) {
    try {
      await firstValueFrom(this.api.verifyEmail(token));
      const user = await this.auth.current();
      if (user) this.auth.update({ ...user, email_verified: true });
      await this.router.navigateByUrl(user ? homeUrl : '/login');
    } catch (error) {
      this.state.set(hasProblem(error, 'validation-failed') ? 'invalid' : 'failed');
    }
  }

  protected async resend() {
    await firstValueFrom(this.api.resendEmailVerification()).catch(() => undefined);
  }
}
