import { describe, expect, it } from 'vitest';
import { formatMoney } from '../src/renderer/components/ui';

describe('workspace money formatting', () => {
  it('uses the workspace locale and falls back safely for invalid historical locales', () => {
    expect(formatMoney('1234.5', 'EUR', 'de-DE')).toBe(new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 8 }).format(1234.5));
    expect(formatMoney('1234.5', 'EUR', 'invalid_locale')).toBe(formatMoney('1234.5', 'EUR', 'en-LK'));
  });
});
