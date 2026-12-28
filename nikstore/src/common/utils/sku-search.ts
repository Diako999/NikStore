import { escapeRegex } from './escape-regex';

const PERSIAN_ZERO = 0x06f0;
const ARABIC_ZERO = 0x0660;

/** Persian (۰-۹) and Arabic-Indic (٠-٩) digits → ASCII, so a SKU typed on a Persian keyboard still matches. */
export function normalizeDigits(input: string): string {
  return input.replace(/[۰-۹٠-٩]/g, (ch) => {
    const code = ch.charCodeAt(0);
    const isPersian = code >= PERSIAN_ZERO && code <= PERSIAN_ZERO + 9;
    return String(code - (isPersian ? PERSIAN_ZERO : ARABIC_ZERO));
  });
}

/** Case-insensitive, regex-safe pattern for matching a typed search term against variant SKUs. */
export function skuRegex(term: string): RegExp {
  return new RegExp(escapeRegex(normalizeDigits(term.trim())), 'i');
}
