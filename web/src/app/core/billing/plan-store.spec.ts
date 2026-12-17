import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import type { components } from '../api/schema';
import { apiBase } from '../http/problem';
import { ParcelsStore } from '../parcels/parcels-store';
import { PlanStore } from './plan-store';

type PlanStatus = components['schemas']['PlanStatus'];
// Novija verzija API-ja može poslati izvor koji generisani klijent još ne poznaje.
type PlanResponse = Omit<PlanStatus, 'source'> & { source: string | null };

const status = {
  plan: { code: 'cuvar', name: 'Čuvar' },
  limits: { parcels: 10, area_ha: 50 },
  usage: { parcels: 3, area_ha: 4.5 },
  ends_at: '2027-01-11T12:00:00Z',
  source: 'google_play',
  renews: true,
} satisfies PlanStatus;

describe('PlanStore', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClientTesting(),
        PlanStore,
        { provide: ParcelsStore, useValue: { monitoringRevision: signal(0) } satisfies Partial<ParcelsStore> },
      ],
    });
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  async function load(response: PlanResponse) {
    const store = TestBed.inject(PlanStore);
    TestBed.tick();
    TestBed.inject(HttpTestingController).expectOne({ method: 'GET', url: `${apiBase}/me/plan` }).flush(response);
    await TestBed.inject(ApplicationRef).whenStable();
    return store;
  }

  it('maps plan usage, limits and Google Play renewal from the HTTP response', async () => {
    const store = await load(status);
    expect(store.current()).toEqual({
      name: 'Čuvar', parcels: 3, area: 4.5, parcelLimit: 10, areaLimit: 50,
      parcelsLeft: 7, areaLeft: 45.5, endsAt: status.ends_at, source: 'google_play', renews: true,
    });
    expect(store.managedIn()).toContain('Google Play');
    expect(store.expiry()).toMatchObject({ label: 'Obnavlja se', at: status.ends_at });
  });

  it('keeps web management visible after automatic renewal is canceled', async () => {
    const store = await load({ ...status, source: 'web', renews: false });
    expect(store.managedIn()).toBe('Pretplatom upravljaš na vebu.');
    expect(store.expiry()).toMatchObject({ label: 'Važi do', at: status.ends_at });
  });

  it.each(['paypal', 'constructor'])('shows renewal without management for unknown source %s', async source => {
    const store = await load({ ...status, source });
    expect(store.managedIn()).toBeNull();
    expect(store.expiry()?.label).toBe('Obnavlja se');
  });
});
