import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, throwError } from 'rxjs';

import { Auth } from '../../core/auth/auth';
import { AuthApi, type User } from '../../core/auth/auth-api';
import { ApiError } from '../../core/http/problem';
import { VerifyEmail } from './verify-email';

@Component({ template: '' })
class Stub {}

const old: User = { id: '1', name: 'Petar', email: 'petar@example.com', role: 'user', permissions: [], suspended: false, email_verified: true, created_at: '2026-12-12T09:30:00Z' };

function setup(verifyEmail: AuthApi['verifyEmail'], me: () => ReturnType<AuthApi['me']>) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'verify-email', component: VerifyEmail },
        { path: 'parcels', component: Stub },
        { path: 'login', component: Stub },
      ]),
      { provide: AuthApi, useValue: { verifyEmail, me } satisfies Partial<AuthApi> },
    ],
  });
}

describe('VerifyEmail', () => {
  it('shows the new address after confirming an email change while signed in', async () => {
    const changed: User = { ...old, email: 'petar.novi@example.com' };
    const me = vi.fn().mockReturnValueOnce(of(old)).mockReturnValueOnce(of(changed));
    setup(() => of(undefined), me);
    const auth = TestBed.inject(Auth);

    await RouterTestingHarness.create('/verify-email?token=noro_ec_abc');
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/parcels'));
    expect(auth.user()?.email).toBe('petar.novi@example.com');
  });

  it('explains when another account took the address in the meantime', async () => {
    const taken = new ApiError({
      type: '/problems/validation-failed', title: 'Podaci nisu ispravni', status: 422,
      errors: { token: ['Ovu adresu je u međuvremenu zauzeo drugi nalog.'] },
    });
    setup(() => throwError(() => taken), () => of(old));

    const harness = await RouterTestingHarness.create('/verify-email?token=noro_ec_abc');
    await vi.waitFor(() => expect(harness.routeNativeElement?.querySelector('[role="alert"]')?.textContent)
      .toBe('Ovu adresu je u međuvremenu zauzeo drugi nalog.'));
  });
});
