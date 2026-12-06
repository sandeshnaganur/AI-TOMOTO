/** Shared presentation helpers. Never invent values — return an em dash for missing data. */

import { getStoredLanguage } from '../i18n/translate';

function dateLocale() {
  return getStoredLanguage() === 'kn' ? 'kn-IN' : undefined;
}

export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(dateLocale(), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(dateLocale(), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/**
 * Formats a confidence value. Backend confidences are 0..1, but values already
 * expressed as 0..100 are accepted too.
 */
export function percent(value, digits = 0) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  const scaled = number >= 0 && number <= 1 ? number * 100 : number;
  return `${scaled.toFixed(digits)}%`;
}

/** "early_blight" / "early-blight" -> "Early Blight". */
export function titleCase(value) {
  if (value === null || value === undefined || value === '') return '';
  return String(value)
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}
