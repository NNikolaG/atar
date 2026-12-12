import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { routes } from './app.routes';
import { App } from './app';
import { Auth } from './core/auth/auth';
import type { User } from './core/auth/auth-api';
import { PlanApi } from './core/billing/plan-api';
import { ParcelsApi } from './core/parcels/parcels-api';
import { sampleAlerts, sampleParcels } from './core/parcels/sample';
import { of } from 'rxjs';

const user: User = {
  id: '0193b3a0-7c5e-7a10-9f2a-6c1d2e3f4a5b', name: 'Petar Petrović', email: 'petar@example.com',
  email_verified: true, created_at: '2026-12-12T09:30:00Z',
};

/** Prijavljen korisnik bez API-ja; tok prijave proverava api-interceptor.spec.ts. */
const signedInAuth: Partial<Auth> = {
  user: signal(user),
  status: signal('signed-in'),
  signedIn: signal(true),
  current: () => Promise.resolve(user),
};

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter(routes), { provide: Auth, useValue: signedInAuth },
        { provide: PlanApi, useValue: { plan: () => of({
          name: 'Čuvar', parcels: 3, area: 5, parcelLimit: 10, areaLimit: 50,
          parcelsLeft: 7, areaLeft: 45, endsAt: '2027-01-11T12:00:00Z',
        }) } satisfies Partial<PlanApi> },
        { provide: ParcelsApi, useValue: { list: () => of(sampleParcels), alerts: () => of(sampleAlerts) } satisfies Partial<ParcelsApi> },
      ],
    })
      .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render title', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/');
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Kontrole');
  });

  it('loads a component by URL and marks only the current sidebar link', async () => {
    const fixture = TestBed.createComponent(App);
    const root: HTMLElement = fixture.nativeElement;
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/components/button');
    await fixture.whenStable();
    expect(root.querySelector('h1')?.textContent).toBe('Dugme');
    expect(root.querySelectorAll('aside [aria-current="page"]')).toHaveLength(1);
    expect(root.querySelectorAll('noro-specimen button')).toHaveLength(3);
    root.querySelector<HTMLInputElement>('noro-specimen input[role="switch"]')!.click();
    await fixture.whenStable();
    expect(root.querySelectorAll('noro-specimen button:disabled')).toHaveLength(3);
    await router.navigateByUrl('/tokens');
    await fixture.whenStable();
    expect(root.querySelector('noro-token-gallery')).toBeTruthy();
    expect(root.querySelector('noro-specimen')).toBeNull();
  });

  it('opens parcels by URL and keeps the shell while switching to alerts', async () => {
    const fixture = TestBed.createComponent(App);
    const root: HTMLElement = fixture.nativeElement;
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/app');
    await fixture.whenStable();
    expect(router.url).toBe('/app/parcels');
    const shell = root.querySelector('noro-shell');
    expect(shell).toBeTruthy();
    const plan = root.querySelector('aside .plan')!;
    expect(plan.textContent).toContain('Čuvar');
    expect(plan.textContent).toContain('3 od 10');
    expect(plan.textContent).toContain('Važi do');
    const search = root.querySelector<HTMLInputElement>('input[type=search]')!;
    search.value = 'livada';
    search.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(root.querySelectorAll('noro-parcels nav a')).toHaveLength(1);
    await router.navigateByUrl('/app/parcels?id=forest');
    await fixture.whenStable();
    expect(root.querySelector('header h1')?.textContent).toBe('Crni bor');
    await router.navigateByUrl('/app/alerts?parcel=forest');
    await fixture.whenStable();
    expect(root.querySelector('noro-shell')).toBe(shell);
    expect(root.querySelectorAll('noro-alerts li')).toHaveLength(1);
    expect(root.querySelector('noro-alerts .title')?.textContent).toBe('Gubitak vegetacije');
  });

  it('updates alert visibility by day without replacing the map or losing the selection', async () => {
    const fixture = TestBed.createComponent(App);
    const root: HTMLElement = fixture.nativeElement;
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/app/parcels?id=meadow');
    await fixture.whenStable();
    const map = root.querySelector('noro-parcel-map');
    const click = async (label: string) => {
      root.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!.click();
      await fixture.whenStable();
    };
    await click('15. oktobar');
    expect(root.querySelector('.notice')).toBeNull();
    await click('Sledeći datum');
    expect(root.querySelector('.notice')?.textContent).toContain('Verovatan gubitak vegetacije');
    await click('Detalji parcele');
    expect(root.querySelector('#parcel-details')).toBeNull();
    await click('Detalji parcele');
    expect(root.querySelector('h1')?.textContent).toBe('Gornja livada');
    expect(root.querySelector('noro-parcel-map')).toBe(map);
  });
});
