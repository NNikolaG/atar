import { AccordionContent, AccordionGroup, AccordionPanel, AccordionTrigger } from '@angular/aria/accordion';
import { Component, inject, signal, viewChild } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { ActionMenu } from '../ui/action-menu/action-menu';
import { ChangeFilter } from '../ui/change-filter/change-filter';
import { Toast } from '../ui/toast/toast';

import { ParcelExample } from './parcel-example';
import { Icon } from '../ui/icon';

type MapLayer = 'satellite' | 'boundaries';

@Component({
  imports: [
    Icon,
    AccordionContent, AccordionGroup, AccordionPanel, AccordionTrigger,
    ActionMenu, ReactiveFormsModule, ChangeFilter, Toast,
  ],
  selector: 'noro-overview',
  styleUrl: './overview.scss',
  templateUrl: './overview.html',
})
export class Overview {
  protected readonly parcel = inject(ParcelExample);
  private readonly toast = viewChild.required(Toast);

  protected handleAction(action: string) {
    const message = this.parcel.handleAction(action);
    if (message) this.toast().show(message);
  }

  protected readonly help = [
    { title: 'Ponašanje kontrola', text: 'Tab pomera fokus. Razmak menja izbor u potvrdnom okviru. Enter u polju primenjuje primer kada je naziv popunjen.' },
    { title: 'Prečice za komande', text: 'Otvori komande pomoću Ctrl + K ili ⌘ + K. Strelicama izaberi radnju, potvrdi je tasterom Enter ili zatvori prozor tasterom Escape.' },
  ];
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
