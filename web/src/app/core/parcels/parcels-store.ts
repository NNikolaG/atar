import { computed, inject, Service } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import type { Parcel } from './parcel';
import { ParcelsApi } from './parcels-api';

/**
 * Parcele prijavljenog korisnika, učitane jednom za celu aplikaciju: zaglavlje, paleta komandi,
 * spisak parcela i upozorenja čitaju isti resurs.
 */
@Service()
export class ParcelsStore {
  private readonly api = inject(ParcelsApi);

  readonly resource = rxResource({ stream: () => this.api.list(), defaultValue: [] });
  readonly all = this.resource.value;
  readonly loading = this.resource.isLoading;
  private readonly byId = computed(() => new Map(this.all().map(parcel => [parcel.id, parcel])));

  find(id: string | null | undefined): Parcel | undefined {
    return id ? this.byId().get(id) : undefined;
  }

  reload() {
    this.resource.reload();
  }
}
