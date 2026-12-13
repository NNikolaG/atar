import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';

import type { components } from '../api/schema';
import { ParcelsApi } from './parcels-api';

type Alert = components['schemas']['Alert'];

const square: Alert['geometry'] = { type: 'MultiPolygon', coordinates: [[[[20, 44], [20.01, 44], [20.01, 44.01], [20, 44]]]] };

function alert(id: string, zone: string, position: Alert['position']): Alert {
  return {
    id, parcel: { id: 'p1', name: 'Šuma' }, kind: 'vegetation_loss', confidence: 'medium', evidence: ['optical'],
    zone: zone as Alert['zone'], area_ha: 4.2, geometry: square, center: { type: 'Point', coordinates: [20.005, 44.005] },
    position, observed_from: '2026-12-01', observed_to: '2026-12-03', feedback: null, created_at: '2026-12-04T06:00:00Z',
  };
}

describe('ParcelsApi', () => {
  it('shows a zone and its area only when the API measured them', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const result = firstValueFrom(TestBed.inject(ParcelsApi).alerts());
    TestBed.inject(HttpTestingController).expectOne(r => r.url.endsWith('/alerts')).flush({
      // Nepoznata vrednost iz novijeg API-ja mora da se ponaša kao „parcel”.
      data: [alert('a', 'detected', 'north'), alert('b', 'parcel', 'center'), alert('c', 'estimated', 'center')],
      meta: { next_cursor: null },
    });
    const [measured, whole, unknown] = await result;

    expect(measured).toMatchObject({ area: 4.2, location: 'Severni deo', zone: square });
    for (const item of [whole, unknown]) expect(item).toMatchObject({ area: null, location: 'Cela parcela', zone: null });
  });
});
