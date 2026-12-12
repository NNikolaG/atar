import type { components } from '../api/schema';
import type { Point } from '../../ui/parcel-map/map-data';

export type LandType = components['schemas']['LandType'];
/** Odgovor korisnika: „tačno”, „lažna uzbuna” ili „moja seča”. */
export type AlertFeedback = components['schemas']['AlertFeedback'];

/**
 * Parcela kako je vide ekrani. Oblik iz API-ja prevodi ParcelsApi, pa promena ugovora ne dira
 * komponente.
 */
export interface Parcel {
  readonly id: string;
  readonly name: string;
  /** Tip zemljišta za prikaz („Šuma”). */
  readonly type: string;
  readonly landType: LandType;
  /** Površina u hektarima. */
  readonly area: number;
  /** Opština; null dok je API ne izvede iz granice. */
  readonly place: string | null;
  readonly center: Point;
  /** SVG putanja skice u okviru 0–100. */
  readonly outline: string;
  /** Spoljni prsten granice (zatvoren), [dužina, širina]. */
  readonly boundary: Point[];
  readonly paused: boolean;
  /** Mala ili uska parcela: vide se samo promene na celoj parceli. */
  readonly limited: boolean;
  /** ISO vreme poslednje izmene granice. */
  readonly geometryUpdatedAt: string;
}

/** Upozorenje iz API-ja, pre spajanja sa svojom parcelom. */
export interface AlertRecord {
  readonly id: string;
  readonly parcelId: string;
  readonly title: string;
  /** Dan snimka koji pokazuje promenu, YYYY-MM-DD. */
  readonly date: string;
  /** Površina promene u hektarima. */
  readonly area: number;
  /** Deo parcele („Severni deo”). */
  readonly location: string;
  /** Spoljni prsten zone promene. */
  readonly zone: Point[];
  /** null dok korisnik ne odgovori. */
  readonly feedback: AlertFeedback | null;
  /** ISO vreme otkrivanja. */
  readonly createdAt: string;
}

export interface ParcelAlert extends AlertRecord {
  readonly parcel: Parcel;
}
