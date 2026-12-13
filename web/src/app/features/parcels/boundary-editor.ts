import { Component, input, output } from '@angular/core';
import { HectaresPipe } from '../../ui/hectares';
import { BoundaryDraft } from './boundary';

@Component({
  selector: 'noro-boundary-editor',
  imports: [HectaresPipe],
  template: `
    @let edit = draft();
    <div class="noro-inline" role="status">
      <strong>Broj tačaka · {{ edit.points().length }}</strong>
      @if (edit.result(); as result) { <strong>≈ {{ result.area | hectares }}</strong> }
      @else if (edit.points().length < 3) { Potrebne su bar tri tačke. }
      @else { <span class="noro-field-error">Proveri preseke, duple tačke i površinu.</span> }
    </div>
    <p class="noro-caption">
      {{ edit.active() === null ? 'Klikni za novu tačku ili izaberi postojeću za pomeranje.' : 'Izaberi novi položaj tačke na mapi.' }}
      Na mapi Enter bira centar. Potvrdom čuvaš novu granicu.
    </p>
    <div class="noro-inline" [inert]="saving()">
      @if (edit.active() !== null) {
        <button type="button" class="noro-button" (click)="edit.remove()">Ukloni tačku</button>
      }
      <button type="button" class="noro-button" [disabled]="!edit.points().length" (click)="edit.replace([])">Crtaj iznova</button>
      <button type="button" class="noro-button" [disabled]="!edit.canUndo()" (click)="edit.undo()">Poništi korak</button>
      <button type="button" class="noro-button" data-variant="ghost" (click)="cancelled.emit()">Otkaži</button>
      <button type="button" class="noro-button" data-variant="primary" [disabled]="!edit.result() || !edit.canUndo()"
        (click)="confirmed.emit()">{{ saving() ? 'Čuvanje…' : 'Potvrdi granicu' }}</button>
    </div>
  `,
  styles: `
    :host {
      border-block-start: 1px solid var(--noro-divider);
      padding: var(--noro-gap-control);
      font: var(--noro-label);
      max-block-size: 38dvh;
      overflow: auto;
    }
    p { margin: var(--noro-gap-tight) 0 var(--noro-gap-inline); }
  `,
})
export class BoundaryEditor {
  readonly draft = input.required<BoundaryDraft>();
  readonly saving = input(false);
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
}
