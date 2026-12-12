import { NgTemplateOutlet } from '@angular/common';
import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterOutlet } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { Workspace } from '../../core/shell/workspace';
import { PageToolbar } from '../../core/shell/page-toolbar';
import { Parcels } from './parcels';

@Component({
  providers: [Workspace],
  imports: [NgTemplateOutlet, RouterOutlet],
  template: '<ng-container [ngTemplateOutlet]="toolbar.template()" /><router-outlet />',
})
class TestShell {
  readonly workspace = inject(Workspace);
  readonly toolbar = inject(PageToolbar);
}

@Component({ template: '' })
class Start {}

describe('Parcels navigation', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'app', component: TestShell, children: [
        { path: 'account', component: Start },
        { path: 'alerts', component: Start },
        { path: 'parcels', component: Parcels },
      ] }])],
    });
  });

  it('resumes both views through account navigation and clears stale context on a new selection', async () => {
    const harness = await RouterTestingHarness.create('/app/alerts?parcel=meadow');
    const workspace = harness.routeDebugElement!.injector.get(Workspace);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/app/parcels?id=meadow&day=18', { state: { sourceAlert: 'east' } });
    workspace.search.set('livada');
    workspace.showDetails.set(false);
    await harness.navigateByUrl('/app/parcels?id=meadow&day=15');
    await harness.navigateByUrl('/app/account');
    expect(workspace.destination('/app/alerts').toString()).toBe('/app/alerts?parcel=meadow');
    expect(workspace.destination('/app/parcels').toString()).toBe('/app/parcels?id=meadow&day=15');
    await harness.navigateByUrl(workspace.map().toString());
    const root = harness.routeNativeElement!;
    expect(root.querySelector<HTMLInputElement>('input[type="search"]')?.value).toBe('livada');
    expect(root.querySelector('#parcel-details')).toBeNull();
    expect(root.querySelector('a[aria-label="Nazad na upozorenja"]')?.getAttribute('href'))
      .toBe('/app/alerts?parcel=meadow');
    await harness.navigateByUrl('/app/parcels?id=forest');
    expect(workspace.sourceAlert()).toBeNull();
    expect(workspace.search()).toBe('');
    await harness.navigateByUrl('/app/alerts');
    expect(workspace.inbox().toString()).toBe('/app/alerts');
  });

  it('renders the toolbar and date when entering an existing shell and changing parcels', async () => {
    const harness = await RouterTestingHarness.create('/app/alerts');
    await harness.navigateByUrl('/app/parcels?id=meadow&day=18');
    const root = harness.routeNativeElement!;
    expect(root.querySelector('h1')?.textContent).toBe('Gornja livada');
    expect(root.querySelector('output')?.textContent).toContain('18. oktobar');
    expect(root.querySelectorAll('nav [role="img"]')).toHaveLength(1);
    await harness.navigateByUrl('/app/parcels?id=forest&day=invalid');
    expect(root.querySelector('h1')?.textContent).toBe('Crni bor');
    expect(root.querySelector('output')?.textContent).toContain('21. oktobar');
  });
});
