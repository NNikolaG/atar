import { Component, computed, input, model } from '@angular/core';

@Component({
  selector: 'noro-split-panel',
  template: `
    <div class="panes" #panes [style.--share]="share() + '%'">
      <div><ng-content select="[startPane]" /></div>
      <div class="handle" #handle role="separator" tabindex="0" aria-orientation="vertical"
        [attr.aria-label]="label()" aria-valuemin="20" aria-valuemax="80"
        [attr.aria-valuenow]="share()" [attr.aria-valuetext]="share() + '%'"
        (keydown)="resize($event)"
        (pointerdown)="start($event, handle)"
        (pointermove)="move($event, handle, panes)">
      </div>
      <div><ng-content select="[endPane]" /></div>
    </div>
  `,
  styles: `
    .panes {
      display: grid;
      grid-template-columns: minmax(0, var(--share)) minmax(0, 1fr);
      overflow-wrap: anywhere;
    }
    .panes > :not(.handle) { overflow: auto; padding: var(--noro-gap-control); }
    .handle {
      grid-column: 2;
      grid-row: 1;
      z-index: 1;
      inline-size: var(--noro-target-size);
      transform: translateX(-50%);
      cursor: col-resize;
      touch-action: none;
      display: grid;
      justify-items: center;
      &:focus-visible { outline-offset: calc(-1 * var(--noro-focus-width)); }
      &::before, &::after {
        content: '';
        grid-area: 1 / 1;
        inline-size: 1px;
        background: var(--noro-outline);
      }
      &::after {
        align-self: center;
        inline-size: var(--noro-gap-tight);
        block-size: var(--noro-target-size);
        border-radius: var(--noro-pill-radius);
      }
      &:is(:hover, :focus-visible, :active)::after { background: var(--noro-action); }
    }
    .panes > :last-child { grid-area: 1 / 2; }
    .panes > :first-child { grid-area: 1 / 1; }
    .panes:has(.handle:active) { user-select: none; }
  `,
})
export class SplitPanel {
  readonly label = input.required<string>();
  readonly position = model(50);
  protected readonly share = computed(() => this.clamp(this.position()));

  private clamp(value: number) {
    return Math.min(80, Math.max(20, Math.round(value)));
  }

  protected resize(event: KeyboardEvent) {
    const targets: Record<string, number> = {
      ArrowLeft: this.share() - 5, ArrowRight: this.share() + 5, Home: 20, End: 80,
    };
    if (!Object.hasOwn(targets, event.key)) return;
    event.preventDefault();
    this.position.set(this.clamp(targets[event.key]));
  }

  protected start(event: PointerEvent, handle: HTMLElement) {
    if (event.isPrimary && event.button === 0) handle.setPointerCapture(event.pointerId);
  }

  protected move(event: PointerEvent, handle: HTMLElement, panes: HTMLElement) {
    if (!handle.hasPointerCapture(event.pointerId)) return;
    const bounds = panes.getBoundingClientRect();
    this.position.set(this.clamp((event.clientX - bounds.left) * 100 / bounds.width));
  }
}
