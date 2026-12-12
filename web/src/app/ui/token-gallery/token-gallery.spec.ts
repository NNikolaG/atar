import { TestBed } from '@angular/core/testing';
import { TokenGallery } from './token-gallery';

describe('TokenGallery', () => {
  afterEach(() => vi.unstubAllGlobals());

  function setup() {
    const fixture = TestBed.createComponent(TokenGallery);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const input = root.querySelector('input')!;
    const filter = (term: string) => {
      input.value = term;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    return { root, filter, fixture };
  }

  it('filters by role, group and CSS expression and restores the full list', () => {
    const { root, filter } = setup();
    const total = root.querySelectorAll('li').length;
    filter('POMOCNI');
    expect(root.querySelector('code')?.textContent).toBe('--noro-text-muted');
    filter('Radijusi');
    expect(Array.from(root.querySelectorAll('code'), el => el.textContent)).toEqual([
      '--noro-control-radius', '--noro-pill-radius', '--noro-panel-radius',
    ]);
    filter('var(--noro-focus)');
    expect(root.querySelector('code')?.textContent).toBe('--noro-focus');
    filter('xyz');
    expect(root.querySelector('output')?.textContent).toContain('Nema rezultata');
    filter('');
    expect(root.querySelectorAll('li')).toHaveLength(total);
  });

  it('keeps only the latest copy confirmation when requests overlap', async () => {
    let finish!: () => void;
    const first = new Promise<void>(resolve => { finish = resolve; });
    const writeText = vi.fn().mockReturnValueOnce(first).mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const { root, fixture } = setup();
    const buttons = root.querySelectorAll('button');
    buttons[0].click();
    buttons[1].click();
    await Promise.resolve();
    finish();
    await fixture.whenStable();
    expect(writeText).toHaveBeenLastCalledWith('var(--noro-surface)');
    expect(root.querySelector('[role="status"]')?.textContent).toContain('var(--noro-surface)');
  });

  it('offers manual copying on denial and clears the message on search', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error()) } });
    const { root, fixture, filter } = setup();
    root.querySelector('button')!.click();
    await fixture.whenStable();
    expect(root.querySelector('.fallback code')?.textContent).toBe('var(--noro-canvas)');
    filter('canvas');
    expect(root.querySelector('.fallback')).toBeNull();
  });
});
