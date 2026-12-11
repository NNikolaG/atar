import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';

import { Auth, safeNext } from './auth';

/** Aplikacija samo za prijavljene; ostali idu na prijavu sa povratkom na traženu stranicu. */
export const signedIn: CanActivateFn = async (_route, state) => {
  const auth = inject(Auth);
  const router = inject(Router);
  return (await auth.current())
    ? true
    : router.createUrlTree(['/login'], { queryParams: { next: state.url } });
};

/** Prijava i registracija nemaju smisla prijavljenom korisniku: vodi ga tamo gde je krenuo. */
export const signedOut: CanActivateFn = async route => {
  const auth = inject(Auth);
  const router = inject(Router);
  return (await auth.current()) ? router.parseUrl(safeNext(route.queryParamMap.get('next'))) : true;
};
