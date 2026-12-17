import type { MultiPolygon } from 'geojson';

import type { components } from '../api/schema';
import type { Point } from '../../ui/parcel-map/map-data';

export type LandType = components['schemas']['LandType'];
/** Nazivi vrsta zemljišta za prikaz, redom kojim se nude. */
export const landTypes: Readonly<Record<LandType, string>> = {
  forest: 'Šuma', orchard: 'Voćnjak', field: 'Njiva', meadow: 'Livada', plot: 'Plac',
};

/** `plan`: parcela ne staje u paket i nastavlja se sama kad paket opet dozvoli; `user`: samo korisnik je nastavlja. */
export type PausedBy = NonNullable<components['schemas']['Parcel']['monitoring_paused_by']>;

/**
 * Nivo upozorenja (odluka 0017): `candidate` je moguća promena koja čeka potvrdu sledećim
 * snimkom, `confirmed` pravo upozorenje, a `dismissed` kandidat koji nije potvrđen.
 */
export type AlertStatus = components['schemas']['Alert']['status'];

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
  /** Granica, svi delovi; [dužina, širina]. */
  readonly boundary: MultiPolygon;
  /** Ko je pauzirao praćenje: korisnik ili paket koji je postao manji; null dok se parcela prati. */
  readonly pausedBy: PausedBy | null;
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
  readonly status: AlertStatus;
  /** Dan snimka koji pokazuje promenu, YYYY-MM-DD. */
  readonly date: string;
  /** Površina promene u hektarima; null kad API zna samo da se parcela promenila, ne i gde. */
  readonly area: number | null;
  /** Deo parcele („Severni deo”). */
  readonly location: string;
  /** Zona promene, svi delovi; null kad zona nije izmerena (tada je location „Cela parcela”). */
  readonly zone: MultiPolygon | null;
  /** null dok korisnik ne odgovori. */
  readonly feedback: AlertFeedback | null;
  /** ISO vreme otkrivanja. */
  readonly createdAt: string;
}

export interface ParcelAlert extends AlertRecord {
  readonly parcel: Parcel;
}

/** Granica pročitana iz datoteke, pre čuvanja. */
export interface ImportedBoundary {
  /** Ime iz datoteke; null kad ga nema. */
  readonly name: string | null;
  /** Granica kako je API očistio; šalje se nepromenjena pri čuvanju. */
  readonly geometry: components['schemas']['MultiPolygon'];
  /** SVG putanja skice u okviru 0–100. */
  readonly outline: string;
  readonly area: number;
  /** Zašto granica ne može da se sačuva; null kad može. */
  readonly problem: string | null;
}

export interface ParcelImport {
  readonly boundaries: readonly ImportedBoundary[];
  /** Tačke i linije iz datoteke koje nisu granice. */
  readonly skipped: number;
}

export interface NewParcel {
  readonly name: string;
  readonly landType: LandType;
  readonly geometry: components['schemas']['MultiPolygon'];
}
