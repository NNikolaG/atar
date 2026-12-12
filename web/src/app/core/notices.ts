import { Service, signal } from '@angular/core';

export type NoticeTone = 'success' | 'error';

export interface Notice {
  readonly message: string;
  readonly tone: NoticeTone;
}

/**
 * Jedno mesto za poruke celoj aplikaciji. Puni ga uglavnom problemInterceptor (greške API-ja i
 * poruke uspeha zadate uz zahtev), a prikazuje jedan `noro-toast` u korenu aplikacije.
 */
@Service()
export class Notices {
  readonly current = signal<Notice | null>(null);

  success(message: string) {
    this.current.set({ message, tone: 'success' });
  }

  error(message: string) {
    this.current.set({ message, tone: 'error' });
  }
}
