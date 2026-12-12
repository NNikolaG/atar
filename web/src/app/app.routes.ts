import { Routes } from '@angular/router';
import { signedIn, signedOut } from './core/auth/auth-guards';
import { pages, overview, tokens } from './gallery/catalog';

export const routes: Routes = [
  {
    path: 'app',
    canActivate: [signedIn],
    loadComponent: () => import('./core/shell/shell').then(m => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'parcels' },
      {
        path: 'parcels', title: 'Parcele · Noro',
        loadComponent: () => import('./features/parcels/parcels').then(m => m.Parcels),
      },
      {
        path: 'parcels/import', title: 'Uvoz parcela · Noro',
        loadComponent: () => import('./features/parcels/parcel-import').then(m => m.ParcelImport),
      },
      {
        path: 'alerts', title: 'Upozorenja · Noro',
        loadComponent: () => import('./features/alerts/alerts').then(m => m.Alerts),
      },
      {
        path: 'account',
        loadComponent: () => import('./features/account/settings').then(m => m.Settings),
        children: [
          {
            path: '', title: 'Nalog · Noro',
            loadComponent: () => import('./features/account/account-settings').then(m => m.AccountSettings),
          },
          {
            path: 'appearance', title: 'Izgled · Noro',
            loadComponent: () => import('./features/account/appearance').then(m => m.Appearance),
          },
          {
            path: 'plan', title: 'Paket i potrošnja · Noro',
            loadComponent: () => import('./features/account/plan-settings').then(m => m.PlanSettings),
          },
        ],
      },
      { path: '**', redirectTo: 'parcels' },
    ],
  },
  {
    path: '',
    loadComponent: () => import('./gallery/gallery').then(m => m.Gallery),
    children: pages.map(page => ({
      path: page.path,
      title: page.title + ' · Noro',
      data: { page },
      loadComponent: page === overview
        ? () => import('./gallery/overview').then(m => m.Overview)
        : page === tokens
          ? () => import('./ui/token-gallery/token-gallery').then(m => m.TokenGallery)
          : () => import('./gallery/specimen').then(m => m.Specimen),
    })),
  },
  {
    // Ekrani bez prijave. Posle galerije: prazna putanja okvira bi inače preuzela i `/`.
    // Putanje reset-password i verify-email su u linkovima iz emaila (API, WEB_URL).
    path: '',
    loadComponent: () => import('./features/account/account-frame').then(m => m.AccountFrame),
    children: [
      {
        path: 'login', title: 'Prijava · Noro', canActivate: [signedOut],
        loadComponent: () => import('./features/account/login').then(m => m.Login),
      },
      {
        path: 'register', title: 'Novi nalog · Noro', canActivate: [signedOut],
        loadComponent: () => import('./features/account/register').then(m => m.Register),
      },
      {
        path: 'forgot-password', title: 'Zaboravljena lozinka · Noro', canActivate: [signedOut],
        loadComponent: () => import('./features/account/forgot-password').then(m => m.ForgotPassword),
      },
      {
        path: 'reset-password', title: 'Nova lozinka · Noro',
        loadComponent: () => import('./features/account/reset-password').then(m => m.ResetPassword),
      },
      {
        path: 'verify-email', title: 'Potvrda emaila · Noro',
        loadComponent: () => import('./features/account/verify-email').then(m => m.VerifyEmail),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
