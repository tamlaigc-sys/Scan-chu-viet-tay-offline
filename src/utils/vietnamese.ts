/**
 * Pure Vietnamese & multilingual text normalization utilities.
 */

export function stripVietnameseDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

export function normalizeForSearch(input: string): string {
  return stripVietnameseDiacritics(input)
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeWordKey(input: string): string {
  return input
    .trim()
    .replace(/^[.,;:!?()"'[\]{}]+|[.,;:!?()"'[\]{}]+$/g, '')
    .toLowerCase();
}

export function matchWordCase(template: string, replacement: string): string {
  if (!template || !replacement) return replacement;
  const letters = template.replace(/[^a-zA-ZÀ-ỹ]/g, '');
  if (!letters) return replacement;

  // ALL CAPS
  if (letters.length > 1 && letters === letters.toUpperCase()) {
    return replacement.toUpperCase();
  }
  // Capitalized first letter
  const firstChar = template.charAt(0);
  if (firstChar === firstChar.toUpperCase() && firstChar !== firstChar.toLowerCase()) {
    return replacement.charAt(0).toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

export function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
