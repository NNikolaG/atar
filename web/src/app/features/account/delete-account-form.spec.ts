import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';

import { Auth } from '../../core/auth/auth';
import { AuthApi } from '../../core/auth/auth-api';
import { ApiError } from '../../core/http/problem';
import { Notices } from '../../core/notices';
import { DeleteAccountForm } from './delete-account-form';

@Component({ template: '' })
class LoginStub {}

describe('DeleteAccountForm', () => {
  it('asks for the password again when it is wrong, then deletes the account and returns to login', async () => {
    const wrong = new ApiError({
      type: '/problems/validation-failed', title: 'Podaci nisu ispravni', status: 422,
      errors: { password: ['Lozinka nije tačna.'] },
    });
    const deleteAccount = vi.fn()
      .mockReturnValueOnce(throwError(() => wrong))
      .mockReturnValueOnce(of(undefined));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'login', component: LoginStub }]),
        { provide: AuthApi, useValue: { deleteAccount } satisfies Partial<AuthApi> },
      ],
    });
    const auth = TestBed.inject(Auth);
    auth.user.set({ id: '1', name: 'Petar', email: 'petar@example.com', role: 'user', permissions: [], suspended: false, email_verified: true, created_at: '2026-12-12T09:30:00Z' });
    auth.status.set('signed-in');

    const fixture = TestBed.createComponent(DeleteAccountForm);
    const root: HTMLElement = fixture.nativeElement;
    document.body.append(root);
    await fixture.whenStable();
    const password = root.querySelector<HTMLInputElement>('#delete-account-password')!;
    const submit = root.querySelector<HTMLButtonElement>('button[type="submit"]')!;

    submit.click();
    await fixture.whenStable();
    expect(deleteAccount).not.toHaveBeenCalled();
    expect(root.querySelector('.noro-field-error')?.textContent).toContain('Unesi lozinku');

    password.value = 'pogrešna';
    password.dispatchEvent(new Event('input'));
    submit.click();
    await fixture.whenStable();
    expect(deleteAccount).toHaveBeenLastCalledWith('pogrešna');
    expect(root.querySelector('.noro-field-error')?.textContent).toContain('Lozinka nije tačna.');
    expect(auth.signedIn()).toBe(true);

    password.value = 'šuma kod potoka';
    password.dispatchEvent(new Event('input'));
    submit.click();
    await fixture.whenStable();
    expect(deleteAccount).toHaveBeenLastCalledWith('šuma kod potoka');
    expect(auth.status()).toBe('signed-out');
    expect(TestBed.inject(Router).url).toBe('/login');
    expect(TestBed.inject(Notices).current()?.message).toBe('Nalog je obrisan. Potvrda stiže na email.');
    root.remove();
  });
});
