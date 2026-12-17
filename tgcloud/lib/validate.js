// Input validation for endpoint payloads. Pure (no SDK import).
// Throws ValidationError; endpoints convert it to EndpointError via lib/http.js.

export class ValidationError extends Error {
  constructor(field, message) {
    super(message);
    this.field = field;
  }
}

export function text(input, field, { required = false, max = 200 } = {}) {
  const value = input?.[field];
  if (value === undefined || value === null || value === '') {
    if (required) throw new ValidationError(field, `${field} is required`);
    return null;
  }
  if (typeof value !== 'string') throw new ValidationError(field, `${field} must be text`);
  const trimmed = value.trim();
  if (required && !trimmed) throw new ValidationError(field, `${field} is required`);
  if (trimmed.length > max) throw new ValidationError(field, `${field} is too long (max ${max})`);
  return trimmed || null;
}

export function int(input, field, { required = false, min = -Infinity, max = Number.MAX_SAFE_INTEGER } = {}) {
  const value = input?.[field];
  if (value === undefined || value === null || value === '') {
    if (required) throw new ValidationError(field, `${field} is required`);
    return null;
  }
  if (!Number.isSafeInteger(value)) throw new ValidationError(field, `${field} must be a whole number`);
  if (value < min || value > max) throw new ValidationError(field, `${field} is out of range`);
  return value;
}

export function num(input, field, { required = false, min = -Infinity, max = 1e9 } = {}) {
  const value = input?.[field];
  if (value === undefined || value === null || value === '') {
    if (required) throw new ValidationError(field, `${field} is required`);
    return null;
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new ValidationError(field, `${field} must be a number`);
  if (value < min || value > max) throw new ValidationError(field, `${field} is out of range`);
  return value;
}

export function oneOf(input, field, values, { required = true } = {}) {
  const value = input?.[field];
  if (value === undefined || value === null) {
    if (required) throw new ValidationError(field, `${field} is required`);
    return null;
  }
  if (!values.includes(value)) throw new ValidationError(field, `${field} must be one of: ${values.join(', ')}`);
  return value;
}

export function bool(input, field, fallback = false) {
  const value = input?.[field];
  if (value === undefined || value === null) return fallback;
  if (typeof value !== 'boolean') throw new ValidationError(field, `${field} must be true or false`);
  return value;
}

// Data URL images produced by the Mini App's resizer (rows stay small), or the
// path of a photo the Cloudflare Worker already moved to R2 (cloudflare/images.js).
export function image(input, field, { maxLength = 60_000 } = {}) {
  const value = input?.[field];
  if (value === undefined || value === null || value === '') return null;
  if (typeof value === 'string' && /^\/img\/[a-f0-9]{64}\.(png|jpg|webp)$/.test(value)) return value;
  // Telegram file ids are only produced by the server (lib/photos.js), never accepted from the client.
  if (typeof value !== 'string' || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value)) {
    throw new ValidationError(field, `${field} must be an image`);
  }
  if (value.length > maxLength) throw new ValidationError(field, `${field} image is too large`);
  return value;
}
