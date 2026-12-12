import { computed, inject, Injectable, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { type Observable, tap } from 'rxjs';

import type { Parcel } from './parcel';
import { ParcelsApi } from './parcels-api';

// Greška pri osvežavanju ne sme da ukloni poslednji uspešan odgovor, čak ni prazan.
function collection<T>(load: () => Observable<readonly T[]>) {
  const last = signal<readonly T[] | null>(null);
  const resource = rxResource({ stream: () => load().pipe(tap(items => last.set(items))) });
  return {
    items: computed(() => last() ?? []),
    ready: computed(() => last() !== null),
    loading: resource.isLoading,
    error: resource.error,
    reload: () => resource.reload(),
  };
}

type Boundary = Pick<Parcel, 'boundary' | 'area' | 'center' | 'outline'>;

/** Podaci i lokalne izmene žive samo dok je otvoren radni prostor prijavljenog korisnika. */
@Injectable()
export class ParcelsStore {
  private readonly api = inject(ParcelsApi);
  private readonly edits = signal(new Map<string, Boundary>());
  readonly parcels = collection(() => this.api.list());
  readonly alerts = collection(() => this.api.alerts());
  readonly all = computed(() => this.parcels.items().map(parcel => {
    const edit = this.edits().get(parcel.id);
    return edit ? { ...parcel, ...edit, change: undefined } : parcel;
  }));
  private readonly byId = computed(() => new Map(this.all().map(parcel => [parcel.id, parcel])));

  find(id: string | null | undefined): Parcel | undefined {
    return id ? this.byId().get(id) : undefined;
  }

  editBoundary(id: string, boundary: Boundary) {
    this.edits.update(edits => new Map(edits).set(id, boundary));
  }

  edited(id: string) {
    return this.edits().has(id);
  }

  reload() {
    this.parcels.reload();
    this.alerts.reload();
  }
}
