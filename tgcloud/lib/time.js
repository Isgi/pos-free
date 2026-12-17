// Local-day helpers using a fixed UTC offset in minutes (Indonesia has no DST).
// Pure (no SDK import), shared with the Mini App.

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
export function dayRange(dateStr, tzOffset) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) throw new Error('date must be YYYY-MM-DD');
  const start = Date.parse(`${dateStr}T00:00:00Z`) / 1000 - tzOffset * 60;
  if (!Number.isFinite(start)) throw new Error('date must be YYYY-MM-DD');
  return [start, start + DAY];
}

// The local dates of `days` days ending at dateStr, oldest first.
export function previousDays(dateStr, days) {
  const end = Date.parse(`${dateStr}T00:00:00Z`) / 1000;
  return Array.from({ length: days }, (_, i) => localDate(end - (days - 1 - i) * DAY, 0));
}
