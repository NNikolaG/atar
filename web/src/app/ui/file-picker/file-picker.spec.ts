import { TestBed } from '@angular/core/testing';
import { FilePicker } from './file-picker';

describe('FilePicker', () => {
  it('checks the extension and clears invalid selections on drop', async () => {
    const fixture = TestBed.createComponent(FilePicker);
    fixture.componentRef.setInput('label', 'Granice');
    fixture.componentRef.setInput('accept', '.kml, .geojson');
    await fixture.whenStable();
    const target: HTMLElement = fixture.nativeElement.querySelector('label');
    const drop = (...files: File[]) => {
      const event = new Event('drop', { cancelable: true });
      Object.defineProperty(event, 'dataTransfer', { value: { files } });
      target.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
    };
    const valid = new File([], 'granice.GeoJSON');
    drop(valid);
    expect(fixture.componentInstance.file()).toBe(valid);
    drop(valid, valid);
    expect(fixture.componentInstance.file()).toBeNull();
    drop(new File([], 'test.kml.txt'));
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Format fajla nije podržan');
    fixture.componentRef.setInput('disabled', true);
    await fixture.whenStable();
    drop(valid);
    expect(fixture.componentInstance.file()).toBeNull();
  });
});
