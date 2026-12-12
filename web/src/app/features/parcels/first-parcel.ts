import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';

import { EmailReminder } from '../../core/auth/email-reminder';
import { FilePicker } from '../../ui/file-picker/file-picker';
import { boundaryFormats } from './boundary-formats';

@Component({
  selector: 'noro-first-parcel',
  imports: [EmailReminder, FilePicker],
  template: `
    <section aria-labelledby="first-title">
      <svg viewBox="0 0 224 96" aria-hidden="true">
        <path class="fields" d="M5 41 81 8l25 12L61 41 28 55 5 41Zm23 14 37 24 31-15m-59-37 24 14 35 23 16 14 27-14 21 13 48-25-25-15 15-8-46-21-19 9-13-5-14 8M19 35l24 14m7 20 31-15M65 79l15 10 22-12m34-59 22 12 23-11m-23 11 16 9 19-2m-61 30 28 16 26-14m-24-22 32 18m-26-49 27 13m-104-4-19-9"/>
        <path class="road" d="M48 89Q82 70 112 78T215 43M65 11q23 22 46 12t44-19"/>
        <path class="boundary" d="m72 43 48-22 32 17-9 17-31 15z"/>
        <path class="rows" d="m83 45 43-20M91 50l43-21m-36 26 44-22m-36 27 42-21m-35 26 31-16"/>
        <g class="points">
          <circle cx="72" cy="43" r="2.5"/><circle cx="120" cy="21" r="2.5"/>
          <circle cx="152" cy="38" r="2.5"/><circle cx="143" cy="55" r="2.5"/><circle cx="112" cy="70" r="2.5"/>
        </g>
      </svg>
      <header aria-live="polite">
        <h2 id="first-title">Dodaj prvu parcelu</h2>
        <p>Uvezi granice iz datoteke, proveri ih na mapi i daj parceli ime. Praćenje počinje kad sačuvaš parcelu.</p>
      </header>
      <noro-file-picker label="Izaberi datoteku" [accept]="formats" (fileChange)="open($event)" />
      <details>
        <summary>Nemam datoteku sa granicama</summary>
        <p>Od geometra zatraži granicu parcele u formatu KML, KMZ ili GeoJSON. Ako dobiješ shapefile, spakuj njegove delove u jednu ZIP datoteku. Fotografija plana ili broj parcele nisu dovoljni za uvoz.</p>
      </details>
      <noro-email-reminder />
    </section>
  `,
  styleUrl: './first-parcel.scss',
})
export class FirstParcel {
  private readonly router = inject(Router);
  protected readonly formats = boundaryFormats;

  protected open(file: File | null) {
    if (file) void this.router.navigate(['/app/parcels/import'], { info: file });
  }
}
