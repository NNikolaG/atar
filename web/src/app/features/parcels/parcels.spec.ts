import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { ParcelsApi } from '../../core/parcels/parcels-api';
import { ParcelsStore } from '../../core/parcels/parcels-store';
import type { AlertRecord } from '../../core/parcels/parcel';
import { sampleAlerts, sampleParcels } from '../../core/parcels/sample';
import { Workspace } from '../../core/shell/workspace';
import { ParcelMap } from '../../ui/parcel-map/parcel-map';
import { Parcels } from './parcels';

describe('Parcels', () => {
  async function open(parcels = sampleParcels, alerts: readonly AlertRecord[] = sampleAlerts) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]), Workspace, ParcelsStore,
        { provide: ParcelsApi, useValue: { list: () => of(parcels), alerts: () => of(alerts) } },
      ],
    });
    const fixture = TestBed.createComponent(Parcels);
    await fixture.whenStable();
    const map: ParcelMap = fixture.debugElement.query(By.directive(ParcelMap)).componentInstance;
    return { fixture, map };
  }

  it('retains the alert history but hides obsolete zones, including those on other parcels', async () => {
    const { fixture, map } = await open(sampleParcels.map(parcel => ({
      ...parcel, geometryUpdatedAt: '2200-01-01T00:00:00Z',
    })));
    expect(map.parcels().every(p => !p.change)).toBe(true);
    expect(map.changeSummary()).toBeUndefined();
    expect(fixture.nativeElement.textContent).toContain('prethodnu granicu');
  });

  it('shows the latest change and marks the selected parcel’s dates', async () => {
    const { fixture, map } = await open();
    expect(map.changeSummary()).toContain('0,12');
    const marked = fixture.debugElement.queryAll(By.css('.dates .event'));
    expect(marked.length).toBe(new Set(sampleAlerts.filter(a => a.parcelId === map.selected().id).map(a => a.date)).size);
  });

  it('does not present the whole parcel as the change zone when the zone was not measured', async () => {
    const unmeasured = sampleAlerts.map(alert => ({ ...alert, area: null, zone: null, location: 'Cela parcela' }));
    const { fixture, map } = await open(sampleParcels, unmeasured);
    expect(map.parcels().every(p => !p.change)).toBe(true);
    expect(map.changeSummary()).toBe('Mesto promene nije izmereno');
    const notice: HTMLElement = fixture.nativeElement.querySelector('.notice');
    expect(notice.textContent).toContain('Cela parcela');
    expect(notice.textContent).not.toContain(' ha');
  });

  it('does not offer single-ring editing when a parcel has a hole', async () => {
    const parcel = sampleParcels[0];
    const { fixture, map } = await open([{ ...parcel, boundary: {
      type: 'MultiPolygon', coordinates: [[parcel.boundary.coordinates[0][0], sampleAlerts[1].zone!.coordinates[0][0]]],
    } }]);
    map.available.emit();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('unutrašnji prsten');
    expect(fixture.nativeElement.textContent).not.toContain('Uredi granicu');
  });
});
