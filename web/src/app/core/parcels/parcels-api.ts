import { Service } from '@angular/core';
import { type Observable, of } from 'rxjs';

import { alerts, parcels } from '../preview-data';
import type { Parcel, ParcelAlert } from './parcel';

export interface AlertFilter {
  /** Samo upozorenja ove parcele; bez filtera sva. */
  readonly parcel?: string | null;
}

/** Privremeni izvor do povezivanja HTTP odgovora sa modelima ekrana. */
@Service()
export class ParcelsApi {
  list(): Observable<readonly Parcel[]> {
    return of(parcels);
  }

  alerts(filter: AlertFilter = {}): Observable<readonly ParcelAlert[]> {
    return of(filter.parcel ? alerts.filter(alert => alert.parcel.id === filter.parcel) : alerts);
  }
}
