import { adminHome } from './admin-access';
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

/** API proverava ovlašćenje pri svakom zahtevu. Ovde usmeravamo korisnika pre otvaranja panela. */
export const adminGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(Auth);
  const router = inject(Router);
  const user = await auth.current();
  if (!user) return router.createUrlTree(['/login'], { queryParams: { next: state.url } });
  return !!adminHome(user) || router.parseUrl('/parcels');
};
