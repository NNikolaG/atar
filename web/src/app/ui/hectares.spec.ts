import { formatHectares } from './hectares';

describe('formatHectares', () => {
  it('uses the Serbian decimal comma and a non-breaking space before the unit', () => {
    expect(formatHectares(4.8)).toBe('4,8 ha');
    expect(formatHectares(12.6049)).toBe('12,6 ha');
  });

  it('keeps four decimals for small areas', () => {
    expect(formatHectares(0.0123)).toBe('0,0123 ha');
  });
});
