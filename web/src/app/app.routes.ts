import { Routes } from '@angular/router';
import { pages, overview, tokens } from './gallery/catalog';

export const routes: Routes = [
  {
    path: 'app',
    loadComponent: () => import('./core/shell/shell').then(m => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'parcels' },
      {
        path: 'parcels', title: 'Parcele · Atar',
        loadComponent: () => import('./features/parcels/parcels').then(m => m.Parcels),
      },
      {
        path: 'alerts', title: 'Upozorenja · Atar',
        loadComponent: () => import('./features/alerts/alerts').then(m => m.Alerts),
      },
      { path: '**', redirectTo: 'parcels' },
    ],
  },
  {
    path: '',
    loadComponent: () => import('./gallery/gallery').then(m => m.Gallery),
    children: pages.map(page => ({
      path: page.path,
      title: page.title + ' · Atar',
      data: { page },
      loadComponent: page === overview
        ? () => import('./gallery/overview').then(m => m.Overview)
        : page === tokens
          ? () => import('./ui/token-gallery/token-gallery').then(m => m.TokenGallery)
          : () => import('./gallery/specimen').then(m => m.Specimen),
    })),
  },
  { path: '**', redirectTo: '' },
];
