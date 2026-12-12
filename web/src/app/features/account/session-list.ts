import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';

import { AuthApi, type Session } from '../../core/auth/auth-api';

const clientNames: Record<Session['client_type'], string> = { web: 'Veb pregledač', ios: 'iPhone', android: 'Android' };
const icons: Record<Session['client_type'], string> = {
  web: 'M2 3.5h12v8H2zM5.5 14h5M8 11.5V14',
  ios: 'M5 1.5h6v13H5zM7.5 12.5h1',
  android: 'M5 1.5h6v13H5zM7.5 12.5h1',
};
const lastUsed = new Intl.DateTimeFormat('sr-Latn', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Aktivne sesije (najnovije prvo). Trenutna se odjavljuje iz menija naloga, ne odavde. */
@Component({
  selector: 'noro-session-list',
  template: `
    <header>
      <h2 id="sessions-title">Uređaji</h2>
      <p>Uređaji na kojima si prijavljen. Odjavi one koje ne prepoznaješ.</p>
    </header>
    @if (sessions.error()) {
      <p class="noro-caption">Lista uređaja nije učitana. <button type="button" class="link" (click)="reload()">Pokušaj ponovo</button></p>
    } @else if (sessions.hasValue()) {
      <ul aria-labelledby="sessions-title">
        @for (session of rows(); track session.id) {
          <li>
            <svg class="noro-icon" viewBox="0 0 16 16" aria-hidden="true"><path [attr.d]="session.icon"/></svg>
            <span class="name">
              {{ session.name }}
              @if (session.current) { <span class="noro-badge" data-tone="success">Ovaj uređaj</span> }
            </span>
            <span class="meta">{{ session.current ? 'Aktivan sada' : 'Poslednja aktivnost ' + session.lastUsed }}</span>
            @if (!session.current) {
              <button type="button" class="noro-button" data-variant="ghost" [attr.aria-label]="'Odjavi ' + session.name + ', ' + session.lastUsed"
                [attr.aria-disabled]="busy()" (click)="revoke(session.id)">Odjavi</button>
            }
          </li>
        }
      </ul>
      @if (others()) {
        <div class="actions">
          <button type="button" class="noro-button" [attr.aria-disabled]="busy()" (click)="revokeOthers()">Odjavi sve ostale uređaje</button>
        </div>
      }
    } @else {
      <div class="noro-skeleton" aria-hidden="true"></div>
      <span class="noro-caption" role="status">Učitavanje uređaja…</span>
    }
  `,
  styleUrl: './settings.scss',
  styles: `
    ul { margin: 0; padding: 0; list-style: none; }
    li {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-items: center;
      column-gap: var(--noro-gap-inline);
      padding-block: var(--noro-gap-inline);
      & + li { border-block-start: 1px solid var(--noro-divider); }
    }
    svg { grid-row: span 2; color: var(--noro-text-muted); }
    .name {
      display: flex; align-items: center; gap: var(--noro-gap-inline); min-inline-size: 0;
      font: var(--noro-label); overflow-wrap: anywhere;
    }
    .meta { grid-column: 2; color: var(--noro-text-muted); font: var(--noro-caption); }
    li > button { grid-column: 3; grid-row: 1 / span 2; }
    .noro-skeleton { block-size: var(--noro-control-height); }
    .noro-caption[role='status'] { position: absolute; clip-path: inset(50%); }
  `,
})
export class SessionList {
  private readonly api = inject(AuthApi);
  protected readonly busy = signal(false);
  protected readonly sessions = rxResource({ stream: () => this.api.sessions() });
  protected readonly rows = computed(() => (this.sessions.hasValue() ? this.sessions.value().data : []).map(session => ({
    id: session.id,
    current: session.current,
    name: session.device_name ?? clientNames[session.client_type],
    icon: icons[session.client_type],
    lastUsed: lastUsed.format(new Date(session.last_used_at)),
  })));
  protected readonly others = computed(() => this.rows().some(row => !row.current));

  reload() {
    this.sessions.reload();
  }

  protected revoke(id: string) {
    void this.run(this.api.revokeSession(id));
  }

  protected revokeOthers() {
    void this.run(this.api.revokeOtherSessions());
  }

  private async run(request: ReturnType<AuthApi['revokeOtherSessions']>) {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await firstValueFrom(request);
    } catch {
      // Poruku je prikazao problemInterceptor.
    } finally {
      this.busy.set(false);
      this.sessions.reload();
    }
  }
}
