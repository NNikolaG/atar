import { computed, Injectable, signal } from '@angular/core';

@Injectable()
export class ParcelExample {
  readonly pinned = signal(false);
  readonly paused = signal(false);
  readonly parcelActions = computed(() => [
    { value: 'pin', label: this.pinned() ? 'Ukloni iz omiljenih' : 'Dodaj u omiljene' },
    { value: 'pause', label: this.paused() ? 'Nastavi praćenje' : 'Pauziraj praćenje' },
  ]);

  handleAction(action: string) {
    if (action === 'pin') {
      this.pinned.update(value => !value);
      return (this.pinned() ? 'Parcela je dodata u omiljene.' : 'Parcela je uklonjena iz omiljenih.');
    } else if (action === 'pause') {
      this.paused.update(value => !value);
      return (this.paused() ? 'Praćenje je pauzirano.' : 'Praćenje je nastavljeno.');
    }
    return undefined;
  }
}
