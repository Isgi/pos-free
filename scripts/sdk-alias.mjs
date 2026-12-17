// Lets plain Node load tgcloud/ modules by mapping `sdk` and `sdk/db` to the
// Cloudflare adapter. Used by scripts/cf-migration.mjs.
import { register } from 'node:module';

const hooks = `
const map = {
  'sdk': new URL('../cloudflare/sdk/index.js', ${JSON.stringify(import.meta.url)}).href,
  'sdk/db': new URL('../cloudflare/sdk/db.js', ${JSON.stringify(import.meta.url)}).href,
};
export async function resolve(specifier, context, next) {
  return map[specifier] ? { url: map[specifier], shortCircuit: true } : next(specifier, context);
}`;
register(`data:text/javascript,${encodeURIComponent(hooks)}`);
