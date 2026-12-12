import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { applyEach, disabled, form, FormField, FormRoot, maxLength, required } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { ApiError } from '../../core/http/problem';
import { type LandType, landTypes } from '../../core/parcels/parcel';
import { ParcelsApi } from '../../core/parcels/parcels-api';
import { ParcelsStore } from '../../core/parcels/parcels-store';
import { PageToolbarContent } from '../../core/shell/page-toolbar';
import { FieldFeedback } from '../../ui/field-feedback';
import { FilePicker } from '../../ui/file-picker/file-picker';
import { HectaresPipe } from '../../ui/hectares';
import { Select } from '../../ui/select/select';

interface Row {
  selected: boolean;
  name: string;
  landType: LandType;
  /** Granica koju API ne prihvata ili koja je već sačuvana; ne nudi se za čuvanje. */
  locked: boolean;
}

const landTypeOptions = Object.entries(landTypes).map(([value, label]) => ({ value, label }));

/**
 * Uvoz granica iz datoteke (npr. od geometra): API pročita datoteku bez čuvanja, korisnik izabere
 * granice, da im ime i vrstu zemljišta, pa se svaka čuva kao nova parcela.
 */
@Component({
  selector: 'atar-parcel-import',
  imports: [FilePicker, FormField, FormRoot, FieldFeedback, Select, HectaresPipe, RouterLink, PageToolbarContent],
  templateUrl: './parcel-import.html',
  styleUrl: './parcel-import.scss',
})
export class ParcelImport {
  private readonly api = inject(ParcelsApi);
  private readonly store = inject(ParcelsStore);
  private readonly router = inject(Router);

  protected readonly landTypes = landTypeOptions;
  protected readonly file = signal<File | null>(null);
  protected readonly preview = rxResource({
    params: () => this.file() ?? undefined,
    stream: ({ params }) => this.api.previewImport(params),
  });
  protected readonly boundaries = computed(() => this.preview.hasValue() ? this.preview.value().boundaries : []);
  protected readonly skipped = computed(() => this.preview.hasValue() ? this.preview.value().skipped : 0);

  /** Poruka API-ja za datoteku koja ne može da se pročita; ostale greške prikazuje problemInterceptor. */
  protected readonly fileError = computed(() => {
    const error = this.preview.error();
    if (!(error instanceof ApiError)) return error ? 'Datoteka nije pročitana. Pokušaj ponovo.' : '';
    return error.is('validation-failed') ? error.problem.errors?.['file']?.[0] ?? error.problem.detail ?? '' : '';
  });

  /** Sačuvane granice (po redu u datoteci) i poruke za one koje API nije prihvatio. */
  protected readonly saved = signal<ReadonlySet<number>>(new Set());
  protected readonly failures = signal<ReadonlyMap<number, string>>(new Map());

  private readonly model = linkedSignal<{ rows: Row[] }>(() => ({
    rows: this.boundaries().map((boundary, index) => ({
      selected: boundary.problem === null,
      name: boundary.name ?? `Parcela ${index + 1}`,
      landType: 'forest',
      locked: boundary.problem !== null,
    })),
  }));

  protected readonly form = form(this.model, path => {
    applyEach(path.rows, row => {
      disabled(row, ({ valueOf }) => valueOf(row.locked));
      required(row.name, { message: 'Unesi ime parcele.', when: ({ valueOf }) => valueOf(row.selected) });
      maxLength(row.name, 100, { message: 'Ime može imati najviše 100 znakova.' });
    });
  }, {
    submission: { action: () => this.save() },
  });

  protected readonly chosen = computed(() => this.model().rows.filter(row => row.selected && !row.locked).length);

  protected restart() {
    this.file.set(null);
    this.saved.set(new Set());
    this.failures.set(new Map());
  }

  /** Čuva izabrane granice jednu po jednu; posle prve parcele koja ne prođe zbog paketa staje. */
  private async save() {
    const created: string[] = [];
    const failures = new Map<number, string>();
    for (const [index, row] of this.model().rows.entries()) {
      if (!row.selected || row.locked) continue;
      try {
        const parcel = await firstValueFrom(this.store.create({
          name: row.name.trim(), landType: row.landType, geometry: this.boundaries()[index].geometry,
        }));
        created.push(parcel.id);
        this.saved.update(saved => new Set(saved).add(index));
        this.model.update(({ rows }) => ({ rows: rows.map((item, at) => at === index ? { ...item, locked: true } : item) }));
      } catch (error) {
        if (error instanceof ApiError && error.is('validation-failed')) {
          const messages = error.problem.errors ?? {};
          failures.set(index, messages['name']?.[0] ?? messages['geometry']?.[0] ?? error.problem.detail ?? 'Granica nije sačuvana.');
          continue;
        }
        // Paket je popunjen ili veza je pukla: poruku je prikazao problemInterceptor, ostale ne šalji.
        break;
      }
    }
    this.failures.set(failures);
    if (created.length && !this.chosen()) {
      await this.router.navigate(['/app/parcels'], { queryParams: { id: created[0] } });
    }
    return undefined;
  }
}
