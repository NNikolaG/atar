import { computed, inject, Injectable } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { ParcelsStore } from '../parcels/parcels-store';
import { PlanApi, type PlanSource } from './plan-api';

const date = new Intl.DateTimeFormat('sr-Latn', { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Gde se pretplatom upravlja (otkazivanje, promena paketa): tamo gde je kupljena. Za probu,
 * dodeljen paket i nepoznat izvor iz novije verzije API-ja ne prikazujemo uputstvo.
 */
const management: Readonly<Record<NonNullable<PlanSource>, string | null>> = {
  trial: null,
  manual: null,
  web: 'Pretplatom upravljaš na vebu.',
  app_store: 'Pretplatom upravljaš u App Store-u na svom iPhone-u.',
  google_play: 'Pretplatom upravljaš u Google Play-u na svom Android telefonu.',
};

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
  /** Kraj paketa za prikaz: obnovljiva pretplata se obnavlja, sve ostalo važi do datuma. */
  readonly expiry = computed(() => {
    const plan = this.current();
    if (!plan?.endsAt) return null;
    return { label: plan.renews ? 'Obnavlja se' : 'Važi do', date: date.format(new Date(plan.endsAt)), at: plan.endsAt };
  });
  readonly managedIn = computed(() => {
    const source = this.current()?.source;
    return source && Object.hasOwn(management, source) ? management[source] : null;
  });
}
