import type { Point } from '../../ui/parcel-map/map-data';

/**
 * Parcela kako je vide ekrani. Oblik iz API-ja (kad ugovor dobije /parcels) prevodi ParcelsApi,
 * pa promena ugovora ne dira komponente.
 */
export interface Parcel {
  readonly id: string;
  readonly name: string;
  readonly type: string;
  /** Površina u hektarima. */
  readonly area: number;
  readonly place: string;
  readonly center: Point;
  /** SVG putanja skice u okviru 0–100. */
  readonly outline: string;
  readonly boundary: Point[];
  readonly change?: Point[];
}

export interface ParcelAlert {
  readonly id: string;
  readonly parcel: Parcel;
  readonly title: string;
  readonly day: number;
  /** Površina promene u hektarima. */
  readonly area: number;
  readonly location: string;
}
