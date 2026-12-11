import { HttpContext, HttpContextToken, HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';

import { Auth } from '../auth/auth';
import { apiBase } from './problem';

/** Zahtev je već ponovljen posle osvežavanja; drugi 401 ide pozivaocu. */
const retried = new HttpContextToken(() => false);

/**
 * Pravila iz contracts/openapi.yaml za veb:
 * 1. svaki zahtev ka API-ju nosi `X-Atar-Client: web` (zaštita od CSRF-a);
 * 2. 401 van `/auth/*` jednom osvežava sesiju i ponavlja zahtev; ako sesija ne može da se
 *    osveži, Auth vraća korisnika na prijavu.
 */
export const apiInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith(apiBase + '/')) return next(request);

  const sent = request.clone({ setHeaders: { 'X-Atar-Client': 'web' } });
  if (request.url.startsWith(apiBase + '/auth/') || request.context.get(retried)) return next(sent);

  const auth = inject(Auth);
  return next(sent).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse && error.status === 401)) return throwError(() => error);
      return from(auth.refresh()).pipe(
        switchMap(result => result === 'refreshed'
          ? next(sent.clone({ context: new HttpContext().set(retried, true) }))
          : throwError(() => error)),
      );
    }),
  );
};
