import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { Auth, safeNext } from '../../core/auth/auth';
import type { User } from '../../core/auth/auth-api';
import { problemInterceptor } from '../../core/http/problem-interceptor';
import type { Schema } from './admin-data';

@Component({ template: '' })
class LandingPage {}

const operator: User = {
  id: '0193b3a0-7c5e-7a10-9f2a-6c1d2e3f4a5b', name: 'Petar', email: 'petar@example.com',
  email_verified: true, role: 'superadmin', created_at: '2026-12-12T09:30:00Z',
};
const item: Schema['AdminSubscription'] = {
  id: '0193b3a0-7c5e-7a10-9f2a-6c1d2e3f4a5c', user: operator, plan_code: 'cuvar',
  plan_name: 'Čuvar', source: 'paddle', status: 'active', renews: true, starts_at: operator.created_at,
  ends_at: '2027-01-12T09:30:00Z', created_at: operator.created_at, source_event_at: null, external_id: 'sub_12',
};

describe('Administracija', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  const user = signal<User | null>(operator);

  beforeEach(async () => {
    user.set(operator);
    TestBed.configureTestingModule({ providers: [
      provideRouter([
        ...routes.filter(route => route.path === 'admin'),
        { path: 'login', component: LandingPage },
        { path: 'parcels', component: LandingPage },
      ]),
      provideHttpClient(withInterceptors([problemInterceptor])), provideHttpClientTesting(),
      { provide: Auth, useValue: { user, current: async () => user() } },
    ] });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => http.verify());

  it('sends a guest to sign in and accepts only local return links', async () => {
    user.set(null);
    await harness.navigateByUrl('/admin/subscriptions');
    const router = TestBed.inject(Router);
    expect(router.url).toMatch(/^\/login\?/);
    expect(safeNext(router.parseUrl(router.url).queryParams['next'])).toBe('/admin/subscriptions');
    expect(safeNext('//example.org/admin')).toBe('/parcels');
  });

  it('keeps ordinary users out of detail routes without requesting admin data', async () => {
    user.set({ ...operator, role: 'user' });
    await harness.navigateByUrl('/admin/users/' + operator.id);
    expect(TestBed.inject(Router).url).toBe('/parcels');
    http.expectNone(req => req.url.startsWith('/api/v1/admin/'));
  });

  async function open(path: string) {
    await harness.navigateByUrl('/admin' + path);
    TestBed.tick();
    return http.expectOne({ method: 'GET', url: '/api/v1/admin' + (path || '/overview') });
  }

  it('shows upcoming renewals and removes the panel when privileges are lost', async () => {
    (await open('')).flush({ users: 4, active_subscriptions: 3, renewals_30d: 1, upcoming: [item] });
    await harness.fixture.whenStable();
    expect(harness.routeNativeElement?.textContent).toContain(operator.email);
    expect(harness.routeNativeElement?.querySelector('a.row')?.getAttribute('href')).toBe('/admin/subscriptions/' + item.id);
    user.set({ ...operator, role: 'user' });
    await harness.fixture.whenStable();
    expect(harness.routeNativeElement?.textContent).not.toContain(operator.email);
  });

  it('restarts pagination on search and hides previous data on 403', async () => {
    (await open('/subscriptions')).flush({ data: [item], meta: { next_cursor: 'abc' } });
    await harness.fixture.whenStable();
    const root = harness.routeNativeElement!;
    root.querySelector<HTMLButtonElement>('main nav button:last-child')!.click();
    TestBed.tick();
    http.expectOne('/api/v1/admin/subscriptions?cursor=abc').flush({ data: [item], meta: { next_cursor: null } });
    await harness.fixture.whenStable();
    const input = root.querySelector('input')!;
    input.value = 'Ana';
    input.dispatchEvent(new Event('input'));
    root.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    TestBed.tick();
    http.expectOne(req => req.params.get('q') === 'Ana' && !req.params.has('cursor')).flush(
      { type: '/problems/forbidden', title: 'Zabranjeno', status: 403 }, { status: 403, statusText: 'Forbidden' });
    await harness.fixture.whenStable();
    expect(root.textContent).not.toContain(operator.email);
    expect(root.querySelector('[role=alert]')?.textContent).toContain('Nemaš dozvolu');
  });

  it('shows canceled subscriptions without announcing a renewal', async () => {
    (await open('/subscriptions/' + item.id)).flush({ ...item, status: 'canceled', renews: false });
    await harness.fixture.whenStable();
    const text = harness.routeNativeElement?.textContent;
    expect(text).toContain('Otkazana');
    expect(text).toContain('sub_12');
    expect(text).not.toContain('Sledeća obnova');
  });
});
