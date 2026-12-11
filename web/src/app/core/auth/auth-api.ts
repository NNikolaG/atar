import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';

import { apiBase } from '../http/problem';
import { notify, quietly } from '../http/problem-interceptor';

// Oblici iz contracts/openapi.yaml (tag identity). Kad core/api dobije generisane tipove, ovo ih koristi.

export interface User {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  /** Dok je false, upozorenja na email se ne šalju; aplikacija podseća. */
  readonly email_verified: boolean;
  readonly created_at: string;
}

export interface Session {
  readonly id: string;
  readonly client_type: 'web' | 'ios' | 'android';
  readonly device_name: string | null;
  readonly created_at: string;
  readonly last_used_at: string;
  readonly expires_at: string;
  readonly current: boolean;
}

/** Veb nikad ne dobija `tokens`: tokeni su u HttpOnly kolačićima. */
export interface AuthSession {
  readonly user: User;
  readonly session: Session;
}

export interface Credentials {
  readonly email: string;
  readonly password: string;
}

export interface Registration extends Credentials {
  readonly name: string;
}

const client = { type: 'web' } as const;

/**
 * Rute prijave i naloga. Zaglavlje X-Atar-Client i osvežavanje sesije dodaje apiInterceptor,
 * a greške i poruke uspeha prikazuje problemInterceptor.
 */
@Service()
export class AuthApi {
  private readonly http = inject(HttpClient);

  login(credentials: Credentials): Observable<AuthSession> {
    return this.http.post<AuthSession>(`${apiBase}/auth/login`, { ...credentials, client });
  }

  register(registration: Registration): Observable<AuthSession> {
    return this.http.post<AuthSession>(`${apiBase}/auth/register`, { ...registration, client });
  }

  refresh(): Observable<AuthSession> {
    // Ishod vidi Auth: istekla sesija za nekog ko nije ni bio prijavljen nije greška.
    return this.http.post<AuthSession>(`${apiBase}/auth/refresh`, { client }, { context: quietly() });
  }

  logout(): Observable<void> {
    return this.http.post<void>(`${apiBase}/auth/logout`, null);
  }

  me(): Observable<User> {
    return this.http.get<User>(`${apiBase}/me`);
  }

  requestPasswordReset(email: string): Observable<void> {
    return this.http.post<void>(`${apiBase}/auth/password/forgot`, { email }, {
      context: notify('Ako nalog postoji, poslali smo link za novu lozinku. Link važi 30 minuta.'),
    });
  }

  resetPassword(token: string, password: string): Observable<void> {
    return this.http.post<void>(`${apiBase}/auth/password/reset`, { token, password }, {
      context: notify('Lozinka je promenjena. Prijavi se novom lozinkom.'),
    });
  }

  verifyEmail(token: string): Observable<void> {
    return this.http.post<void>(`${apiBase}/auth/email/verify`, { token }, { context: notify('Email je potvrđen.') });
  }

  resendEmailVerification(): Observable<void> {
    return this.http.post<void>(`${apiBase}/me/email/verification`, null, {
      context: notify('Poslali smo novi link za potvrdu. Link važi 48 sati.'),
    });
  }
}
