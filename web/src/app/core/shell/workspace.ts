import { inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';

interface RecentParcel {
  id: string;
  /** Dan na vremenskoj traci (YYYY-MM-DD); null kad parcela nema upozorenja. */
  day: string | null;
}

/** Živi koliko i okvir prijavljenog korisnika. Direktan link uvek ima prednost. */
@Injectable()
export class Workspace {
  private readonly router = inject(Router);
  readonly map = signal(this.router.parseUrl('/app/parcels'));
  readonly inbox = signal(this.router.parseUrl('/app/alerts'));
  readonly returnTo = signal(this.map());
  readonly showList = signal(true);
  readonly showDetails = signal(true);
  readonly search = signal('');
  readonly sourceAlert = signal<string | null>(null);

  readonly lastAlert = signal<string | null>(null);
  readonly preview = signal<string | null>(null);
  readonly recent = signal<readonly RecentParcel[]>([]);

  remember({ id }: Omit<RecentParcel, 'day'>, day: string | null) {
    this.recent.update(items => [
      { id, day }, ...items.filter(item => item.id !== id).slice(0, 2),
    ]);
  }

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe(event => {
      if (!(event instanceof NavigationEnd)) return;
      const url = this.router.parseUrl(event.urlAfterRedirects);
      const path = url.root.children['primary']?.segments.map(segment => segment.path).join('/');
      if (path === 'app/parcels') {
        const id = url.queryParamMap.get('id');
        if (id !== this.map().queryParamMap.get('id')) {
          this.search.set('');
          this.sourceAlert.set(null);
        }
        const alert = this.router.currentNavigation()?.extras.state?.['sourceAlert'];
        if (typeof alert === 'string') {
          this.sourceAlert.set(alert);
          this.lastAlert.set(alert);
        }
        this.map.set(this.router.createUrlTree(['/app/parcels'], {
          queryParams: { id, day: url.queryParamMap.get('day') },
        }));
        this.returnTo.set(this.map());
      } else if (path === 'app/alerts') {
        const parcel = url.queryParamMap.get('parcel');
        if (parcel !== this.inbox().queryParamMap.get('parcel')) {
          this.sourceAlert.set(null);
          this.lastAlert.set(null);
          this.preview.set(null);
        }
        this.inbox.set(this.router.createUrlTree(['/app/alerts'], { queryParams: { parcel } }));
        this.returnTo.set(this.inbox());
      }
    });
  }

  destination(path: string) {
    if (path === '/app/parcels') return this.map();
    if (path === '/app/alerts') return this.inbox();
    return this.router.parseUrl(path);
  }
}
