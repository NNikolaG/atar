import { Component, input, output } from '@angular/core';
import { HectaresPipe } from '../../ui/hectares';
import { BoundaryDraft } from './boundary';

@Component({
  selector: 'atar-boundary-editor',
  imports: [HectaresPipe],
  template: `
    @let edit = draft();
    <div class="atar-inline" role="status">
      <strong>Broj tačaka · {{ edit.points().length }}</strong>
      @if (edit.result(); as result) { <strong>≈ {{ result.area | hectares }}</strong> }
      @else if (edit.points().length < 3) { Potrebne su bar tri tačke. }
      @else { <span class="atar-field-error">Proveri preseke, duple tačke i površinu.</span> }
    </div>
    <p class="atar-caption">
      {{ edit.active() === null ? 'Klikni za novu tačku ili izaberi postojeću za pomeranje.' : 'Izaberi novi položaj tačke na mapi.' }}
      Na mapi Enter bira centar. Izmene važe do osvežavanja.
    </p>
    <div class="atar-inline">
      @if (edit.active() !== null) {
        <button type="button" class="atar-button" (click)="edit.remove()">Ukloni tačku</button>
      }
      <button type="button" class="atar-button" [disabled]="!edit.points().length" (click)="edit.replace([])">Crtaj iznova</button>
      <button type="button" class="atar-button" [disabled]="!edit.canUndo()" (click)="edit.undo()">Poništi korak</button>
      <button type="button" class="atar-button" data-variant="ghost" (click)="cancelled.emit()">Otkaži</button>
      <button type="button" class="atar-button" data-variant="primary" [disabled]="!edit.result() || !edit.canUndo()"
        (click)="confirmed.emit()">Potvrdi granicu</button>
    </div>
  `,
  styles: `
    :host {
      border-block-start: 1px solid var(--atar-divider);
      padding: var(--atar-gap-control);
      font: var(--atar-label);
      max-block-size: 38dvh;
      overflow: auto;
    }
    p { margin: var(--atar-gap-tight) 0 var(--atar-gap-inline); }
  `,
})
export class BoundaryEditor {
  readonly draft = input.required<BoundaryDraft>();
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
}
