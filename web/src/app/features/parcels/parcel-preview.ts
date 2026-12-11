import { Service, signal } from '@angular/core';
import { parcels } from '../../core/preview-data';

@Service()
export class ParcelPreview {
  readonly parcels = signal(parcels);
}
