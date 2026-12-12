import { computed, inject, Injectable } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { ParcelsStore } from '../parcels/parcels-store';
import { PlanApi } from './plan-api';

const date = new Intl.DateTimeFormat('sr-Latn', { day: 'numeric', month: 'short', year: 'numeric' });

/** Jedan odgovor za navigaciju, podešavanja i uvoz. Živi koliko i prijavljeni radni prostor. */
@Injectable()
export class PlanStore {
  private readonly api = inject(PlanApi);
  private readonly parcels = inject(ParcelsStore);
  readonly status = rxResource({
    params: this.parcels.monitoringRevision,
    stream: () => this.api.plan(),
  });
  readonly current = computed(() => this.status.hasValue() ? this.status.value() : null);
  readonly expiry = computed(() => {
    const end = this.current()?.endsAt;
    return end ? date.format(new Date(end)) : null;
  });
}
