import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { applyEach, disabled, form, FormField, FormRoot, maxLength, required } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { overflow, type Plan } from '../../core/billing/plan-api';
import { PlanStore } from '../../core/billing/plan-store';
import { Notices } from '../../core/notices';
import { ApiError } from '../../core/http/problem';
import { type LandType, landTypes } from '../../core/parcels/parcel';
import { ParcelsApi } from '../../core/parcels/parcels-api';
import { ParcelsStore } from '../../core/parcels/parcels-store';
import { PageToolbarContent } from '../../core/shell/page-toolbar';
import { Workspace } from '../../core/shell/workspace';
import { Icon } from '../../ui/icon';
import { bounds, type MapParcel } from '../../ui/parcel-map/map-data';
import { ParcelMap } from '../../ui/parcel-map/parcel-map';
import { FieldFeedback } from '../../ui/field-feedback';
import { FilePicker } from '../../ui/file-picker/file-picker';
import { formatHectares, HectaresPipe } from '../../ui/hectares';
import { Select } from '../../ui/select/select';
import { boundaryFormats } from './boundary-formats';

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
function parcelsWord(count: number) {
  const last = count % 10;
  const teen = count % 100 >= 11 && count % 100 <= 14;
  return last === 1 && !teen ? 'parcela' : last >= 2 && last <= 4 && !teen ? 'parcele' : 'parcela';
}

/** „U paket Besplatno staje još 1 parcela do 10 ha.”; prazno kad paket nema ograničenja. */
export function planRoom({ name, parcelsLeft, areaLeft }: Plan): string {
  if (parcelsLeft === 0 || areaLeft === 0) return `Paket ${name} je popunjen.`;
  const parcels = parcelsLeft === null ? '' : ` još ${parcelsLeft} ${parcelsWord(parcelsLeft)}`;
  const area = areaLeft === null ? '' : `${parcels ? ' do' : ' još'} ${formatHectares(areaLeft)}`;
  return parcels || area ? `U paket ${name} staje${parcels}${area}.` : '';
}

@Component({
  selector: 'noro-parcel-import',
  imports: [Icon, ParcelMap, FilePicker, FormField, FormRoot, FieldFeedback, Select, HectaresPipe, RouterLink, PageToolbarContent],
  templateUrl: './parcel-import.html',
  styleUrl: './parcel-import.scss',
})
export class ParcelImport {
  private readonly api = inject(ParcelsApi);
  private readonly store = inject(ParcelsStore);
  private readonly router = inject(Router);

  protected readonly back = inject(Workspace).map;
  protected readonly landTypes = landTypeOptions;
  private readonly notices = inject(Notices);
  protected readonly formats = boundaryFormats;
  // Datoteka stiže samo tokom prelaska sa praznog spiska, bez upisa u istoriju pregledača.
  protected readonly file = signal<File | null>(this.initialFile());

  private initialFile() {
    const info = this.router.currentNavigation()?.extras.info;
    return info instanceof File ? info : null;
  }

  protected readonly preview = rxResource({
    params: () => this.file() ?? undefined,
    stream: ({ params }) => this.api.previewImport(params),
  });
  protected readonly boundaries = computed(() => this.preview.hasValue() ? this.preview.value().boundaries : []);
  protected readonly skipped = computed(() => this.preview.hasValue() ? this.preview.value().skipped : 0);

  protected readonly inspecting = signal<number | null>(null);
  protected readonly mapped = computed(() => this.boundaries().flatMap<MapParcel>((item, index) => {
    if (item.problem) return [];
    const boundary = item.geometry;
    const [[west, south], [east, north]] = bounds([{ boundary }]);
    return [{
      id: String(index), place: null, outline: item.outline, boundary,
      center: [(west + east) / 2, (south + north) / 2],
    }];
  }));
  protected readonly current = computed(() => {
    const index = this.inspecting();
    if (index === null) return null;
    const parcel = this.mapped().find(item => item.id === String(index));
    return parcel && {
      parcel, name: this.model().rows[index].name || `Parcela ${index + 1}`, area: this.boundaries()[index].area,
    };
  });

  protected pick(id: string) {
    this.inspecting.set(Number(id));
  }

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
      disabled(row, { when: ({ valueOf }) => valueOf(row.locked) });
      required(row.name, { message: 'Unesi ime parcele.', when: ({ valueOf }) => valueOf(row.selected) });
      maxLength(row.name, 100, { message: 'Ime može imati najviše 100 znakova.' });
    });
  }, {
    submission: { action: () => this.save() },
  });

  protected readonly chosen = computed(() => this.model().rows.filter(row => row.selected && !row.locked).length);

  protected readonly plan = inject(PlanStore).status;
  protected readonly room = computed(() => this.plan.hasValue() ? planRoom(this.plan.value()) : '');

  /** Izabrane granice (po redu u datoteci) koje ne staju u ostatak paketa. */
  protected readonly overPlan = computed<ReadonlySet<number>>(() => {
    if (!this.plan.hasValue()) return new Set();
    const picked = this.model().rows.flatMap((row, index) => row.selected && !row.locked ? [index] : []);
    const over = overflow(this.plan.value(), picked.map(index => this.boundaries()[index].area));
    return new Set([...over].map(at => picked[at]));
  });

  protected restart() {
    this.file.set(null);
    this.saved.set(new Set());
    this.failures.set(new Map());
  }

  /** Čuva izabrane granice jednu po jednu; posle prve parcele koja ne prođe zbog paketa staje. */
  private async save() {
    if (this.overPlan().size) return undefined;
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
    if (created.length) this.plan.reload();
    if (created.length && !this.chosen()) {
      const opened = await this.router.navigate(['/parcels'], { queryParams: { id: created[0] } });
      if (opened) this.notices.success(created.length === 1 ? 'Parcela je sačuvana.' : 'Parcele su sačuvane.');
    }
    return undefined;
  }
}
