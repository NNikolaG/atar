import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';

import { Theme } from '../core/theme';
import { groups, overview, pages } from './catalog';
import { ParcelExample } from './parcel-example';
import { CommandPalette } from '../ui/command-palette/command-palette';
import { Select } from '../ui/select/select';
import { Toast } from '../ui/toast/toast';

@Component({
  imports: [CommandPalette, NgTemplateOutlet, RouterLink, RouterOutlet, Select, Toast],
  providers: [ParcelExample],
  selector: 'noro-gallery',
  styleUrl: './gallery.scss',
  templateUrl: './gallery.html',
})
export class Gallery {
  protected readonly theme = inject(Theme);
  private readonly router = inject(Router);
  private readonly parcel = inject(ParcelExample);
  private readonly toast = viewChild.required(Toast);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  protected readonly groups = groups;
  protected readonly page = signal(overview);
  protected readonly commands = computed(() => [
    ...pages.map(item => ({
      value: item.path ? '/design/' + item.path : '/design',
      label: item === overview ? 'Prikaži komponente' : item.path === 'tokens' ? 'Prikaži tokene' : item.title,
      group: 'Stranice',
    })),
    ...this.parcel.parcelActions().map(action => ({ ...action, group: 'Gornja livada' })),
  ]);

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe(event => {
      if (!(event instanceof NavigationEnd)) return;
      this.page.set(this.router.routerState.snapshot.root.firstChild?.firstChild?.data['page'] ?? overview);
      if (event.id > 1) {
        this.heading().nativeElement.focus({ preventScroll: true });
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
}
