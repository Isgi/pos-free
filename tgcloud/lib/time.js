// Local-day helpers using a fixed UTC offset in minutes (Indonesia has no DST).
// Pure (no SDK import), shared with the Mini App.
import { ValidationError } from './validate.js';

const DAY = 86400;

// 'YYYY-MM-DD' of a unix time, in the store's local time.
export function localDate(unix, tzOffset) {
  return new Date((unix + tzOffset * 60) * 1000).toISOString().slice(0, 10);
}

// 'YYYY-MM-DD HH:MM' of a unix time, in the store's local time.
export function localDateTime(unix, tzOffset) {
  return new Date((unix + tzOffset * 60) * 1000).toISOString().slice(0, 16).replace('T', ' ');
}

// [start, end) unix seconds of a local calendar day.
// Throws ValidationError for anything that isn't a real calendar date (e.g. 2026-02-31).
export function dayRange(dateStr, tzOffset) {
  const midnightUtc = /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? Date.parse(`${dateStr}T00:00:00Z`) / 1000 : NaN;
  if (!Number.isFinite(midnightUtc) || localDate(midnightUtc, 0) !== dateStr) {
    throw new ValidationError('date', 'date must be a real date (YYYY-MM-DD)');
  }
  const start = midnightUtc - tzOffset * 60;
  return [start, start + DAY];
}

// The local dates of `days` days ending at dateStr, oldest first.
export function previousDays(dateStr, days) {
  const end = Date.parse(`${dateStr}T00:00:00Z`) / 1000;
  return Array.from({ length: days }, (_, i) => localDate(end - (days - 1 - i) * DAY, 0));
}

// Minutes east of UTC for this device right now (WIB = 420). Clamped to the range setupStore accepts.
export function deviceTzOffset(date = new Date()) {
  return Math.max(-720, Math.min(840, -date.getTimezoneOffset()));
}

// "WIB", "WITA", "WIT", or "UTC+5:30" for other offsets.
export function zoneLabel(tzOffset) {
  const named = { 420: 'WIB', 480: 'WITA', 540: 'WIT' }[tzOffset];
  if (named) return named;
  const sign = tzOffset < 0 ? '-' : '+';
  const abs = Math.abs(tzOffset);
  return `UTC${sign}${Math.floor(abs / 60)}${abs % 60 ? `:${String(abs % 60).padStart(2, '0')}` : ''}`;
}
