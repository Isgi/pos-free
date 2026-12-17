// Health check: `npx tgcloud run endpoints/ping '{}'` should print { ok: true, ... }.
export default async function () {
  return { ok: true, time: Math.floor(Date.now() / 1000), webCrypto: !!globalThis.crypto?.getRandomValues };
}
