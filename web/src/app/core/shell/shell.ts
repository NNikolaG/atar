import { Menu, MenuItem, MenuTrigger } from '@angular/aria/menu';
import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, DOCUMENT, ElementRef, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { Icon } from '../../ui/icon';
import { type Command, CommandPalette } from '../../ui/command-palette/command-palette';
import { isModifierShortcut, modifierLabel } from '../../ui/shortcut';
import { Tooltip } from '../../ui/tooltip/tooltip';
import { DayPipe } from '../../ui/day';
import { Auth } from '../auth/auth';
import { AuthApi } from '../auth/auth-api';
import { PlanStore } from '../billing/plan-store';
import { ParcelsStore } from '../parcels/parcels-store';
import { Theme } from '../theme';
import { Workspace } from './workspace';
import { PageToolbar } from './page-toolbar';

const catalogIcon = 'M2 2h5v5H2zM10 2h4v5h-4zM2 10h5v4H2zM10 10h4v4h-4z';
const themeIcon = 'M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2v12';
const accountIcon = 'M8 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2.5 14.5a5.5 5.5 0 0 1 11 0';
const logoutIcon = 'M6 2.5H3.5v11H6M10 5l3 3-3 3M13 8H6';

@Component({
  selector: 'noro-shell',
  providers: [Workspace, ParcelsStore, PlanStore],
  imports: [
    Icon, NgTemplateOutlet, RouterLink, RouterLinkActive, RouterOutlet,
    Menu, MenuItem, MenuTrigger, CommandPalette, Tooltip, DayPipe,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
  host: {
    '[class.collapsed]': 'collapsed()',
    '(document:keydown)': 'shortcut($event)',
  },
})
export class Shell {
  private readonly router = inject(Router);
  private readonly window = inject(DOCUMENT).defaultView;
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');
  private readonly drawer = viewChild.required<ElementRef<HTMLDialogElement>>('drawer');
  private readonly authApi = inject(AuthApi);
  protected readonly auth = inject(Auth);
  protected readonly plan = inject(PlanStore);
  protected readonly theme = inject(Theme);
  protected readonly workspace = inject(Workspace);
  protected readonly toolbar = inject(PageToolbar);
  protected readonly modifier = modifierLabel();
  protected readonly catalogIcon = catalogIcon;
  protected readonly logoutIcon = logoutIcon;
  protected readonly accountIcon = accountIcon;
  protected readonly collapsed = signal(true);
  private readonly store = inject(ParcelsStore);
  protected readonly recent = computed(() => this.workspace.recent().flatMap(({ id, day }) => {
    const parcel = this.store.find(id);
    return parcel ? [{ id, day, name: parcel.name, outline: parcel.outline }] : [];
  }));
  /** Broj stoji samo tamo gde nešto čeka korisnika (upozorenja), kao inbox; ukupan broj parcela je šum. */
  protected readonly links = computed(() => [
    { value: '/app/parcels', label: 'Parcele', count: null, path: 'M2 4 7 2l7 3-2 8-7 1-3-4Z M2 10l6-3-1-5m1 5 4 6' },
    { value: '/app/alerts', label: 'Upozorenja', count: this.store.unanswered(), path: 'M3 7a5 5 0 0 1 10 0v2l1 3H2l1-3Zm4 7h2' },
  ]);
  protected readonly commands = computed<readonly Command[]>(() => [
    ...this.links().map(({ value, label, path }) => ({ value, label, icon: path, group: 'Navigacija' })),
    { value: '/', label: 'Dizajn sistem', icon: catalogIcon, group: 'Navigacija' },
    ...this.store.all().map(parcel => ({
      value: '/app/parcels?id=' + parcel.id, label: parcel.name,
      detail: [parcel.type, parcel.place].filter(Boolean).join(' · '), icon: this.links()[0].path, group: 'Parcele',
    })),
    { value: '/app/parcels/import', label: 'Uvezi parcele iz datoteke (KML, KMZ, GeoJSON, shapefile)', group: 'Radni prostor' },
    { value: 'refresh', label: 'Osveži parcele i upozorenja', group: 'Radni prostor' },
    ...this.theme.options
      .filter(option => option.value !== this.theme.value())
      .map(option => ({ value: option.value, label: 'Tema: ' + option.label, icon: themeIcon, group: 'Podešavanja' })),
    { value: '/app/account', label: 'Nalog: ime, lozinka i uređaji', icon: accountIcon, group: 'Nalog' },
    { value: '/app/account/appearance', label: 'Izgled i tema', icon: themeIcon, group: 'Podešavanja' },
    { value: '/app/account/plan', label: 'Paket i potrošnja', group: 'Podešavanja' },
    { value: 'logout', label: 'Odjavi se', icon: logoutIcon, group: 'Nalog' },
  ]);

  protected choose(value: string | undefined) {
    if (!value) return;
    if (value === 'refresh') {
      this.store.reload();
    } else if (value === 'logout') {
      void this.auth.logout().catch(() => undefined);
    } else if (value.startsWith('/')) {
      this.drawer().nativeElement.close();
      void this.router.navigateByUrl(this.workspace.destination(value));
    } else {
      this.theme.change(value);
    }
  }

  protected resendVerification() {
    // Ishod (potvrdu ili grešku) prikazuje problemInterceptor.
    void firstValueFrom(this.authApi.resendEmailVerification()).catch(() => undefined);
  }

  protected shortcut(event: KeyboardEvent) {
    if (!isModifierShortcut(event, '\\')) return;
    const drawer = this.drawer().nativeElement;
    if (!drawer.open && drawer.ownerDocument.querySelector('dialog[open]')) return;
    event.preventDefault();
    if (this.window?.matchMedia('(max-width: 52rem)').matches) {
      if (drawer.open) drawer.close();
      else drawer.showModal();
    } else {
      this.collapsed.update(collapsed => !collapsed);
    }
  }

  protected focusContent() {
    this.main().nativeElement.focus({ preventScroll: true });
  }
}
