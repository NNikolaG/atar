import { Routes } from '@angular/router';
import { pages, overview, tokens } from './gallery/catalog';

export const routes: Routes = [
  ...pages.map(page => ({
    path: page.path,
    title: page.title + ' · Atar',
    data: { page },
    loadComponent: page === overview
      ? () => import('./gallery/overview').then(m => m.Overview)
      : page === tokens
        ? () => import('./ui/token-gallery/token-gallery').then(m => m.TokenGallery)
        : () => import('./gallery/specimen').then(m => m.Specimen),
  })),
  { path: '**', redirectTo: '' },
];
