import { DOCUMENT } from '@angular/common';
import type { HttpResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { AuthApi } from '../../core/auth/auth-api';

/** Ime iz `Content-Disposition: attachment; filename="..."`, inače ime po današnjem datumu. */
function exportFileName(response: HttpResponse<unknown>, today: Date): string {
  const header = response.headers.get('Content-Disposition') ?? '';
  const name = /filename="?([^";]+)"?/i.exec(header)?.[1];
  return name ?? `noro-izvoz-${today.toISOString().slice(0, 10)}.json`;
}

/** Preuzimanje svih podataka naloga (profil, paket, uređaji, parcele, upozorenja) kao JSON. */
@Component({
  selector: 'noro-export-data',
  template: `
    <header>
      <h2 id="export-title">Tvoji podaci</h2>
      <p>Profil, paket, uređaji, parcele i upozorenja u jednom JSON fajlu.</p>
    </header>
    <div class="actions">
      <button class="noro-button" type="button" aria-describedby="export-title" [attr.aria-disabled]="busy()" (click)="download()">
        {{ busy() ? 'Pripremanje…' : 'Preuzmi moje podatke' }}
      </button>
    </div>
  `,
  styleUrl: './settings.scss',
})
export class ExportData {
  private readonly api = inject(AuthApi);
  private readonly document = inject(DOCUMENT);
  protected readonly busy = signal(false);

  protected async download() {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const response = await firstValueFrom(this.api.exportData());
      // Zahtev ide preko XHR-a (zaglavlje X-Noro-Client), pa pregledač ne preuzima fajl sam.
      const file = new Blob([JSON.stringify(response.body, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(file);
      const link = this.document.createElement('a');
      link.href = url;
      link.download = exportFileName(response, new Date());
      link.click();
      setTimeout(() => URL.revokeObjectURL(url));
    } catch {
      // Grešku (npr. previše izvoza za sat) prikazuje problemInterceptor.
    } finally {
      this.busy.set(false);
    }
  }
}
