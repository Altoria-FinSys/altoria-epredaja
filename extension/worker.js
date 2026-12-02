import {
  EfilingError, DAY_MS, LEASE_MS, requirePrepared, requireSelection, observationKey, readWindow, validateObservation,
} from "./core.js";

let queue = Promise.resolve();
async function trustedStorage() {
  await chrome.storage.local.setAccessLevel({accessLevel: "TRUSTED_CONTEXTS"});
  await chrome.storage.session.setAccessLevel({accessLevel: "TRUSTED_CONTEXTS"});
}
function requirePanel(sender) {
  if (sender.id !== chrome.runtime.id || sender.url !== chrome.runtime.getURL("panel.html")) {
    throw new EfilingError("Zahtjev nije stigao iz Altorijina dodatka.");
  }
}
async function handle(message, sender) {
  requirePanel(sender);
  await trustedStorage();
  if (!message || typeof message.action !== "string") throw new EfilingError("Zahtjev nije valjan.");
  const now = Date.now();
  if (message.action === "prepared") {
    const prepared = requirePrepared(message.value);
    if (prepared.createdMs > now || now - prepared.createdMs > 300000) throw new EfilingError("Ponovno pripremite XML.");
    const safe = Object.fromEntries(["version", "id", "kind", "period", "oib", "company", "sha256", "createdMs", "altoriaTabId"]
      .map(k => [k, prepared[k]]));
    const selection = requireSelection(prepared);
    if (selection.endpoint) {
      safe.endpoint = selection.endpoint;
      safe.companyToken = selection.companyToken;
    }
    await chrome.storage.session.set({prepared: safe});
    return {prepared: safe};
  }
  if (message.action === "state") {
    const {prepared} = await chrome.storage.session.get("prepared");
    return {prepared: prepared && now - prepared.createdMs < DAY_MS && prepared.createdMs <= now ? prepared : null};
  }
  if (message.action === "forgetPrepared") {
    await chrome.storage.session.remove("prepared");
    return {prepared: null};
  }
  if (!["reserve", "commit", "abort"].includes(message.action)) throw new EfilingError("Nepodržana radnja.");
  const key = observationKey(message.identity);
  const saved = await chrome.storage.local.get(key);
  const record = saved[key] || {};
  const allowed = readWindow(record.last || null, now);
  if (message.action === "reserve") {
    if (!allowed.allowed) return {cached: record.last, nextMs: allowed.nextMs};
    if (record.lease && record.lease.until > now) throw new EfilingError("Uvid je već u tijeku. Pričekajte završetak.");
    const lease = {id: crypto.randomUUID(), until: now + LEASE_MS};
    await chrome.storage.local.set({[key]: {...record, lease}});
    return {lease: lease.id};
  }
  if (!record.lease || record.lease.id !== message.lease) throw new EfilingError("Uvid je istekao ili je već obrađen.");
  if (message.action === "abort") {
    await chrome.storage.local.set({[key]: {last: record.last || null}});
    return {aborted: true};
  }
  if (record.lease.until < now || !allowed.allowed) throw new EfilingError("Uvid je istekao. Ponovno ga pokrenite.");
  const safe = validateObservation(message.value, message.identity);
  const last = {...safe, successMs: now, nextMs: now + DAY_MS};
  await chrome.storage.local.set({[key]: {last}});
  return {last, nextMs: last.nextMs};
}
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  const task = queue.then(() => handle(message, sender));
  queue = task.catch(() => {});
  task.then(value => reply({ok: true, value}), error => reply({
    ok: false, error: error instanceof EfilingError ? error.message : "Dodatak nije uspio sačuvati stanje. Pokušajte ponovno.",
  }));
  return true;
});
chrome.runtime.onInstalled.addListener(() => { trustedStorage().catch(() => {}); });
