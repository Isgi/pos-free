// Worker bindings (DB, IMAGES, BOT_TOKEN, …). Set once per request by cloudflare/worker.js.
// The env object is the same for every request of a Worker, so a module variable is safe.
let env = null;
export function setEnv(e) { env = e; }
export function getEnv() {
  if (!env) throw new Error('Cloudflare env not set');
  return env;
}
