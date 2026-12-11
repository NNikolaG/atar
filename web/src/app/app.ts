import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, DOCUMENT, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';

import { groups, overview, pages } from './gallery/catalog';
import { ParcelExample } from './gallery/parcel-example';
import { CommandPalette } from './ui/command-palette/command-palette';
import { Select } from './ui/select/select';
import { Toast } from './ui/toast/toast';

@Component({
  imports: [CommandPalette, NgTemplateOutlet, RouterLink, RouterOutlet, Select, Toast],
  providers: [ParcelExample],
  selector: 'atar-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  private readonly root = inject(DOCUMENT).documentElement;
  private readonly router = inject(Router);
  private readonly parcel = inject(ParcelExample);
  private readonly toast = viewChild.required(Toast);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  protected readonly groups = groups;
  protected readonly page = signal(overview);
  protected readonly themes = [
    { value: 'system', label: 'Sistemska' },
    { value: 'light', label: 'Svetla' },
    { value: 'dark', label: 'Tamna' },
  ];
  protected readonly commands = computed(() => [
    ...pages.map(item => ({
      value: '/' + item.path,
      label: item === overview ? 'Prikaži komponente' : item.path === 'tokens' ? 'Prikaži tokene' : item.title,
    })),
    ...this.parcel.parcelActions().map(action => ({ ...action, label: action.label + ' · Gornja livada' })),
  ]);

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe(event => {
      if (!(event instanceof NavigationEnd)) return;
      this.page.set(this.router.routerState.snapshot.root.firstChild?.data['page'] ?? overview);
      if (event.id > 1) {
        this.heading().nativeElement.focus({ preventScroll: true });
        window.scrollTo(0, 0);
      }
    });
  }

  protected runCommand(command: string) {
    if (command.startsWith('/')) {
      void this.router.navigateByUrl(command);
    } else {
      const message = this.parcel.handleAction(command);
      if (message) this.toast().show(message);
    }
  }

  protected changeTheme(theme: string) {
    if (theme === 'light' || theme === 'dark') {
      this.root.dataset['theme'] = theme;
    } else {
      delete this.root.dataset['theme'];
    }
  }
}
