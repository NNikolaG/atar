import { HttpErrorResponse } from '@angular/common/http';

/** Osnova svih ruta API-ja; u razvoju je Angular proxy prosleđuje na API (proxy.conf.json). */
export const apiBase = '/api/v1';

/**
 * Stabilni kodovi grešaka iz contracts/openapi.yaml (tabela "Greške"). `network` nije od API-ja:
 * znači da odgovor nije stigao ili nije u obliku problema (mreža, proxy, API ugašen).
 */
export type ProblemType =
  | 'bad-request'
  | 'validation-failed'
  | 'invalid-credentials'
  | 'unauthenticated'
  | 'invalid-refresh-token'
  | 'csrf-header-missing'
  | 'forbidden'
  | 'not-found'
  | 'refresh-conflict'
  | 'too-many-requests'
  | 'server-error'
  | 'network';

/** Greška API-ja po RFC 9457; `title` i `detail` su na srpskom i smeju da se prikažu. */
export interface Problem {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail?: string;
  readonly errors?: Readonly<Record<string, readonly string[]>>;
}

/** Jedini oblik greške koji HttpClient vraća pozivaocima (pretvara ga problemInterceptor). */
export class ApiError extends Error {
  constructor(readonly problem: Problem) {
    super(problem.title);
    this.name = 'ApiError';
  }

  is(type: ProblemType): boolean {
    return this.problem.type === `/problems/${type}`;
  }
}

function isProblem(value: unknown): value is Problem {
  return typeof value === 'object' && value !== null
    && typeof (value as Problem).type === 'string' && typeof (value as Problem).title === 'string';
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof HttpErrorResponse && isProblem(error.error)) return new ApiError(error.error);
  const status = error instanceof HttpErrorResponse ? error.status : 0;
  return new ApiError(status >= 500
    ? { type: '/problems/server-error', title: 'Greška na serveru', detail: 'Pokušaj ponovo malo kasnije.', status }
    : { type: '/problems/network', title: 'Server ne odgovara', detail: 'Proveri vezu i pokušaj ponovo.', status });
}

export function hasProblem(error: unknown, type: ProblemType): boolean {
  return error instanceof ApiError && error.is(type);
}

/** Tekst poruke za korisnika: naslov, pa detalj ako postoji. */
export function problemMessage(problem: Problem): string {
  return problem.detail ? `${problem.title}. ${problem.detail}` : problem.title;
}
