import { Tab, TabList, TabPanel, Tabs } from '@angular/aria/tabs';
import { Component, computed, DOCUMENT, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { ActionMenu } from './ui/action-menu/action-menu';
import { ChangeFilter } from './ui/change-filter/change-filter';
import { Select } from './ui/select/select';
import { TokenGallery } from './ui/token-gallery/token-gallery';

type MapLayer = 'satellite' | 'boundaries';

@Component({
  imports: [ActionMenu, ReactiveFormsModule, ChangeFilter, Select, TokenGallery, Tabs, TabList, Tab, TabPanel],
  selector: 'atar-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  private readonly root = inject(DOCUMENT).documentElement;

  protected readonly themes = [
    { value: 'system', label: 'Sistemska' },
    { value: 'light', label: 'Svetla' },
    { value: 'dark', label: 'Tamna' },
  ];

  protected changeTheme(theme: string) {
    if (theme === 'light' || theme === 'dark') {
      this.root.dataset['theme'] = theme;
    } else {
      delete this.root.dataset['theme'];
    }
  }

  protected readonly pinned = signal(false);
  protected readonly paused = signal(false);
  protected readonly parcelActions = computed(() => [
    { value: 'pin', label: this.pinned() ? 'Ukloni iz omiljenih' : 'Dodaj u omiljene' },
    { value: 'pause', label: this.paused() ? 'Nastavi praćenje' : 'Pauziraj praćenje' },
  ]);

  protected handleAction(action: string) {
    if (action === 'pin') this.pinned.update(value => !value);
    if (action === 'pause') this.paused.update(value => !value);
  }

  protected readonly layer = signal<MapLayer>('satellite');
  protected readonly draftLayer = new FormControl<MapLayer>('satellite', { nonNullable: true });
  protected readonly applied = signal('');

  protected openLayerDialog(dialog: HTMLDialogElement) {
    this.draftLayer.reset(this.layer());
    dialog.showModal();
    dialog.querySelector<HTMLInputElement>('input:checked')?.focus();
  }

  protected readonly parcelError = signal('');

  protected validateParcel(input: HTMLInputElement) {
    this.parcelError.set(input.validity.valid ? '' : 'Unesite naziv parcele koji sadrži bar jedan znak osim razmaka.');
  }

  protected resetParcel() {
    this.parcelError.set('');
    this.applied.set('');
  }

  protected apply(parcel: HTMLInputElement, notify: boolean) {
    this.validateParcel(parcel);
    if (!parcel.validity.valid) {
      parcel.focus();
      return;
    }

    const notifications = notify ? 'uključena' : 'isključena';
    this.applied.set(`Za parcelu „${parcel.value.trim()}“ obaveštenja su ${notifications}.`);
  }
}
