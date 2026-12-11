import { NgTemplateOutlet } from '@angular/common';
import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { type Command, CommandPalette } from '../../ui/command-palette/command-palette';
import { Select } from '../../ui/select/select';
import { alerts, parcels } from '../preview-data';
import { Theme } from '../theme';

@Component({
  selector: 'atar-shell',
  imports: [NgTemplateOutlet, RouterLink, RouterLinkActive, RouterOutlet, CommandPalette, Select],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
  host: { '[class.collapsed]': 'collapsed()' },
})
export class Shell {
  private readonly router = inject(Router);
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');
  protected readonly theme = inject(Theme);
  protected readonly collapsed = signal(true);
  protected readonly links = [
    { value: '/app/parcels', label: 'Parcele', count: parcels.length, path: 'M2 4 7 2l7 3-2 8-7 1-3-4Z M2 10l6-3-1-5m1 5 4 6' },
    { value: '/app/alerts', label: 'Upozorenja', count: alerts.length, path: 'M3 7a5 5 0 0 1 10 0v2l1 3H2l1-3Zm4 7h2' },
  ];
  protected readonly commands: readonly Command[] = [
    ...this.links.map(({ value, label, path }) => ({ value, label, icon: path, group: 'Navigacija' })),
    { value: '/', label: 'Dizajn sistem', icon: 'M2 2h5v5H2zM10 2h4v5h-4zM2 10h5v4H2zM10 10h4v4h-4z', group: 'Navigacija' },
    ...parcels.map(parcel => ({
      value: '/app/parcels?id=' + parcel.id, label: parcel.name, icon: this.links[0].path, group: 'Parcele',
    })),
  ];

  protected navigate(url: string) {
    void this.router.navigateByUrl(url);
  }

  protected focusContent() {
    this.main().nativeElement.focus({ preventScroll: true });
  }
}
