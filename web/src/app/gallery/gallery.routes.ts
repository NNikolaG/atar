import type { Routes } from '@angular/router';
import { overview, pages, tokens } from './catalog';

export const galleryRoutes: Routes = pages.map(page => ({
  path: page.path,
  title: page.title + ' · Noro',
  data: { page },
  loadComponent: page === overview
    ? () => import('./overview').then(m => m.Overview)
    : page === tokens
      ? () => import('../ui/token-gallery/token-gallery').then(m => m.TokenGallery)
      : () => import('./specimen').then(m => m.Specimen),
}));
