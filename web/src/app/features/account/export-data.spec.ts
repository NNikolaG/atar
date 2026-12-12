import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { AuthApi, type AccountExport } from '../../core/auth/auth-api';
import { ExportData } from './export-data';

describe('ExportData', () => {
  it('saves the account export under the name the API gives', async () => {
    const body = { exported_at: '2026-12-12T22:00:00Z', parcels: [] } as unknown as AccountExport;
    const headers = new HttpHeaders({ 'Content-Disposition': 'attachment; filename="noro-izvoz-2026-12-12.json"' });
    TestBed.configureTestingModule({
      providers: [{
        provide: AuthApi,
        useValue: { exportData: () => of(new HttpResponse({ body, headers })) } satisfies Partial<AuthApi>,
      }],
    });
    let saved: Blob | undefined;
    vi.spyOn(URL, 'createObjectURL').mockImplementation(file => { saved = file as Blob; return 'blob:izvoz'; });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const clicked: HTMLAnchorElement[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { clicked.push(this); });

    const fixture = TestBed.createComponent(ExportData);
    await fixture.whenStable();
    (fixture.nativeElement as HTMLElement).querySelector('button')!.click();
    await vi.waitFor(() => expect(clicked).toHaveLength(1));

    expect(clicked[0].download).toBe('noro-izvoz-2026-12-12.json');
    expect(clicked[0].href).toBe('blob:izvoz');
    expect(JSON.parse(await saved!.text())).toEqual(body);
  });
});
