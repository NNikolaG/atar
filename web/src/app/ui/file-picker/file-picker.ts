import { Component, input, model, signal } from '@angular/core';

@Component({
  selector: 'atar-file-picker',
  template: `
    <label class="atar-stack" [class.over]="over() && !disabled()"
      (dragover)="$event.preventDefault(); over.set(true)" (dragleave)="over.set(false)"
      (drop)="drop($event)">
      {{ label() }}
      <span class="atar-caption">Prevuci fajl ili ga izaberi sa uređaja. Dozvoljeni formati {{ accept() }}</span>
      <input type="file" [accept]="accept()" [disabled]="disabled()" #picker
        (change)="choose(picker.files); picker.value = ''">
    </label>
    <div role="status">
      @if (error()) { <span class="atar-field-error">{{ error() }}</span> }
      @if (file(); as selected) {
        <div class="atar-inline">
          {{ selected.name }}
          <button type="button" class="atar-button" [disabled]="disabled()"
            (click)="file.set(null); picker.focus()">Ukloni</button>
        </div>
      }
    </div>
  `,
  styles: `
    label {
      position: relative;
      padding: var(--atar-gap-panel);
      gap: var(--atar-gap-tight);
      border: 1px dashed var(--atar-outline);
      border-radius: var(--atar-panel-radius);
      font: var(--atar-label);
      background: var(--atar-canvas);
    }
    label.over { background: var(--atar-selected); border-color: var(--atar-action); }
    label:focus-within { outline: var(--atar-focus-width) solid var(--atar-focus); }
    label:has(:disabled) { opacity: .55; }
    input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; }
    input:enabled { cursor: pointer; }
    [role=status] { overflow-wrap: anywhere; }
    [role=status]:not(:empty) { margin-block-start: var(--atar-gap-inline); }
  `,
})
export class FilePicker {
  readonly label = input.required<string>();
  readonly accept = input.required<string>();
  readonly disabled = input(false);
  readonly file = model<File | null>(null);
  protected readonly over = signal(false);
  protected readonly error = signal('');

  protected drop(event: DragEvent) {
    event.preventDefault();
    this.over.set(false);
    this.choose(event.dataTransfer?.files);
  }

  protected choose(files?: FileList | null) {
    if (this.disabled() || !files?.length) return;
    const file = files[0];
    const extensions = this.accept().toLowerCase().split(',').map(value => value.trim());
    const valid = extensions.some(ext => ext.startsWith('.') && file.name.toLowerCase().endsWith(ext));
    this.error.set(files.length > 1 ? 'Izaberi samo jedan fajl.' : valid ? '' : 'Format fajla nije podržan.');
    this.file.set(this.error() ? null : file);
  }
}
