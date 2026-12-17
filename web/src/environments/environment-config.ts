// Tipovi su odvojeni jer razvojni build zamenjuje environment.ts (fileReplacements).

/** Paket koji se kupuje na vebu i njegove Paddle cene (`pri_...`) za godišnje i mesečno plaćanje. */
export interface PaddlePlan {
  readonly name: string;
  readonly year: string;
  readonly month: string;
}

/** Paddle za kupovinu na vebu. Token je javan (client-side), API ključ nikad ne ide u veb. */
export interface PaddleConfig {
  readonly environment: 'sandbox' | 'production';
  readonly token: string;
  readonly plans: readonly PaddlePlan[];
}

export interface Environment {
  /** null: kupovina na vebu se ne nudi (produkcijski nalog kod Paddle-a još ne postoji). */
  readonly paddle: PaddleConfig | null;
}
