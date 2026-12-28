import { normalizeDigits, skuRegex } from './sku-search';

describe('sku-search', () => {
  it('turns Persian and Arabic-Indic digits into ASCII', () => {
    expect(normalizeDigits('AB-۱۲۳٤٥')).toBe('AB-12345');
  });

  it('matches case-insensitively and treats regex characters literally', () => {
    expect(skuRegex('nik-1.2').test('NIK-1.2-RED')).toBe(true);
    expect(skuRegex('nik-1.2').test('NIK-1x2')).toBe(false);
  });

  it('matches a SKU typed with Persian digits', () => {
    expect(skuRegex('NK-۱۰۲').test('NK-102')).toBe(true);
  });
});
