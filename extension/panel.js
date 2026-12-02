import {
  EfilingError, ALTORIA, PORTALS, requireOib, requireSelection, parseFilingXml, sha256, requirePrepared,
} from "./core.js";
import {readAltoriaFilings, fetchAltoriaFiling, readEporezna, showAltoriaConfirmation} from "./probes.js";

class UserNotice extends Error {}
const $ = id => document.getElementById(id);
let candidates = [];
let prepared = null;
let xmlBytes = null;
let working = false;
const choiceKey = v => v.companyToken ? v.companyToken + ":" + v.id : v.id;
const date = ms => new Intl.DateTimeFormat("hr-HR", {dateStyle: "short", timeStyle: "short"}).format(ms);
async function worker(action, extra = {}) {
  let result;
  try { result = await chrome.runtime.sendMessage({action, ...extra}); }
  catch { throw new UserNotice("Dodatak nije dostupan. Ponovno ga otvorite."); }
  if (!result?.ok) throw new UserNotice(result?.error || "Dodatak nije dovršio radnju.");
  return result.value;
}
function note(text, error = false) {
  $("notice").textContent = text;
  $("notice").dataset.error = String(error);
}
async function task(fn) {
  if (working) return;
  working = true;
  const controls = [...document.querySelectorAll("button, input, select")];
  const previous = controls.map(el => el.disabled);
  controls.forEach(el => { el.disabled = true; });
  document.querySelector("main").setAttribute("aria-busy", "true");
  try { await fn(); } catch (error) {
    note(error instanceof UserNotice || error instanceof EfilingError ?
      error.message : "Radnja nije dovršena. Provjerite prijavu i pokušajte ponovno.", true);
  } finally {
    controls.forEach((el, i) => { el.disabled = previous[i]; });
    $("filing").disabled = !candidates.length;
    $("prepare").disabled = !candidates.length;
    document.querySelector("main").removeAttribute("aria-busy");
    working = false;
  }
}
async function activeTab(origin, path) {
  let tab;
  try { [tab] = await chrome.tabs.query({active: true, currentWindow: true}); }
  catch { throw new UserNotice("Aktivna kartica nije dostupna. Ponovno otvorite dodatak."); }
  if (!tab?.id || !tab.url) throw new UserNotice("Otvorite dodatak iz željene kartice portala.");
  const u = new URL(tab.url);
  if (!(Array.isArray(origin) ? origin : [origin]).includes(u.origin) || (path && !(Array.isArray(path) ? path : [path]).includes(u.pathname))) {
    throw new UserNotice(origin === ALTORIA ? "Otvorite Altoriju → PDV i prijave pa ponovno dodatak." :
      "Otvorite prijavljenu ePoreznu pa ponovno dodatak.");
  }
  return tab;
}
async function execute(tab, func, args = []) {
  let results;
  try { results = await chrome.scripting.executeScript({target: {tabId: tab.id}, func, args}); }
  catch { throw new UserNotice("Uvid nije dopušten. Provjerite prijavu i ponovno otvorite dodatak iz aktivne kartice."); }
  if (results.length !== 1 || results[0].frameId !== 0 || results[0].error ||
      !Object.hasOwn(results[0], "result") || results[0].result == null) {
    throw new UserNotice("Uvid u aktivnu karticu nije dopušten ili je kartica promijenjena.");
  }
  return results[0].result;
}
function showPrepared(value) {
  prepared = requirePrepared(value);
  $("prepared").hidden = false;
  $("preparation-controls").open = false;
  $("company").textContent = prepared.company;
  $("prepared-label").textContent = prepared.kind + " · " + prepared.period.slice(5) + "-" + prepared.period.slice(0, 4);
  $("prepared-oib").textContent = prepared.oib;
  $("hash").textContent = prepared.sha256;
  $("oib").value = prepared.oib;
  $("download").hidden = !xmlBytes;
}
function showObservation(value, cached = false) {
  $("observation").hidden = false;
  $("checked-at").textContent = (cached ? "Sačuvani uvid: " : "Uvid zabilježen: ") + date(value.successMs);
  $("next-at").textContent = "Sljedeći uvid nakon " + date(value.nextMs) + ".";
  $("observed-rows").replaceChildren();
  const labels = {vrsta: "Obrazac", razdoblje: "Razdoblje", stanje: "Stanje", zaprimljeno: "Zaprimljeno"};
  for (const row of value.rows) {
    const li = document.createElement("li");
    li.textContent = Object.entries(row).map(([key, text]) => labels[key] + ": " + text).join(" · ");
    $("observed-rows").append(li);
  }
  $("observation-note").textContent = value.rows.length ?
    "Prikazane oznake prenesene su s otvorene stranice. Službena potvrda određuje predaju; ovo opažanje ne mijenja stanje obrasca u Altoriji." :
    value.emptyTableVisible ?
    "Otvoreni popis prikazuje da nema zapisa. Opažanje vrijedi samo za kriterije otvorene na portalu; nije potvrda svih razdoblja." :
    "Podržani popis nema prikazanih redaka. Predaja nije potvrđena.";
}
$("read-altoria").addEventListener("click", () => task(async () => {
  note("Čitam postojeće prijave iz aktivne Altorije…");
  const tab = await activeTab(ALTORIA, ["/filings", "/epredaja", "/klijent/epredaja"]);
  const values = await execute(tab, readAltoriaFilings);
  if (!Array.isArray(values)) throw new UserNotice("Popis prijava nije čitljiv.");
  const all = values.filter(v => v.downloadableLink).map(v => ({...requireSelection(v), oib:v.oib, companyLabel: typeof v.companyLabel === "string" ? v.companyLabel.slice(0,240) : ""}));
  const ids = new Set(all.map(v => [v.companyToken || "", v.id].join(":")));
  if (ids.size !== all.length) throw new UserNotice("Popis prijava nije jednoznačan.");
  candidates = all;
  $("filing").replaceChildren();
  const initial = new Option("— Odaberite prijavu —", "");
  $("filing").add(initial);
  for (const value of candidates) $("filing").add(new Option(
    (value.companyLabel ? value.companyLabel + " · " : "") + value.kind + " · " + value.period.slice(5) + "-" + value.period.slice(0, 4), choiceKey(value)));
  const marked = candidates.filter(value => values.some(row =>
    row.downloadableLink && row.selected && choiceKey(row) === choiceKey(value)));
  if (candidates.length === 1 || marked.length === 1) {
    const first = marked[0] || candidates[0]; $("filing").value = choiceKey(first);
    if (first.oib) $("oib").value = first.oib;
  }
  note(candidates.length ? "Odaberite prijavu i potvrdite OIB tvrtke. Poslužitelj provjerava smije li se XML izdati." :
    "Nema postojećeg PDV-a ili PDV-S-a. Najprije pripremite obrazac u Altoriji.");
}));
$("prepare-form").addEventListener("submit", event => {
  event.preventDefault();
  task(async () => {
    xmlBytes = null;
    prepared = null;
    $("prepared").hidden = true;
    $("preparation-controls").open = true;
    $("observation").hidden = true;
    $("download").hidden = true;
    await worker("forgetPrepared");
    const oib = requireOib($("oib").value.trim());
    const selection = candidates.find(v => choiceKey(v) === $("filing").value);
    requireSelection(selection);
    const tab = await activeTab(ALTORIA, ["/filings", "/epredaja", "/klijent/epredaja"]);
    note("Provjeravam izvorni XML i ovlasti u Altoriji…");
    const xml = await execute(tab, fetchAltoriaFiling, [selection]);
    const facts = parseFilingXml(xml, selection, oib);
    const sha = await sha256(xml);
    const value = {version: 1, ...facts, ...(selection.endpoint ? {endpoint:selection.endpoint, companyToken:selection.companyToken} : {}), sha256: sha, createdMs: Date.now(), altoriaTabId: tab.id};
    const saved = await worker("prepared", {value});
    xmlBytes = new TextEncoder().encode(xml);
    showPrepared(saved.prepared);
    note("XML je pripremljen. Preuzmite ga, a zatim otvorite službeni portal.");
  });
});
$("download").addEventListener("click", () => task(async () => {
  if (!xmlBytes || !prepared) throw new UserNotice("Ponovno pripremite XML iz Altorije.");
  if (await sha256(xmlBytes) !== prepared.sha256) throw new UserNotice("Otisak datoteke ne odgovara pripremi.");
  const href = URL.createObjectURL(new Blob([xmlBytes], {type: "application/xml;charset=utf-8"}));
  const a = document.createElement("a");
  a.href = href;
  a.download = prepared.kind + "_" + prepared.oib + "_" + prepared.period + ".xml";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 30000);
  note("Preuzimanje je pokrenuto. Provjerite mapu Preuzimanja; obrazac još nije predan.");
}));
$("filing").addEventListener("change", () => {
  const chosen = candidates.find(v => choiceKey(v) === $("filing").value);
  if (chosen?.oib) $("oib").value = chosen.oib;
});
$("transfer").addEventListener("click", () => task(async () => {
  if (!prepared?.endpoint) throw new UserNotice("Za automatizirani prijenos otvorite Altoria ePredaju i pripremite prijavu.");
  const tab = await activeTab(["https://upo.porezna-uprava.hr", "https://e-porezna.porezna-uprava.hr"]);
  const context = await execute(tab, readEporezna, ["identity"]);
  if (context.oib !== prepared.oib) throw new UserNotice("Na ePoreznoj je odabrana druga tvrtka.");
  const source = await chrome.tabs.get(prepared.altoriaTabId).catch(() => null);
  if (!source?.url || new URL(source.url).origin !== ALTORIA) throw new UserNotice("Ponovno otvorite izvornu Altoriju i pripremite prijavu.");
  note("Ponovno provjeravam izvornu verziju i prenosim XML…");
  const xml = await execute(source, fetchAltoriaFiling, [requireSelection(prepared)]);
  const facts = parseFilingXml(xml, prepared, prepared.oib);
  if (await sha256(xml) !== prepared.sha256) throw new UserNotice("Prijava je promijenjena. Ponovno je pripremite u Altoriji.");
  const result = await execute(tab, readEporezna, ["transfer", {...context, transfer:{...prepared, ...facts, xml}}]);
  if (result?.delivered !== true || result.submitted !== false || result.sha256 !== prepared.sha256) throw new UserNotice("Prijenos nije potvrđen. Upotrijebite preuzeti XML.");
  note("XML je prenesen u ulaz obrasca. Ako ePorezna prikaže upozorenje o zamjeni podataka, pregledajte ga i odaberite Nastavi. Zatim odaberite Provjeri te dovršite svoj pregled i potpis na ePoreznoj.");
}));
$("observe").addEventListener("click", () => task(async () => {
  if (!prepared) throw new UserNotice("Najprije pripremite XML za odabranu tvrtku u Altoriji.");
  const tab = await activeTab(["https://upo.porezna-uprava.hr", "https://e-porezna.porezna-uprava.hr"]);
  const portal = new URL(tab.url);
  if (portal.origin === "https://e-porezna.porezna-uprava.hr" &&
      portal.pathname !== "/Workspaces/WorkspaceFormData/WorkspaceFormData.aspx") {
    throw new UserNotice("Na ePoreznoj otvorite Obrasci → Pregled dostavljenih obrazaca te odaberite vrstu i razdoblje.");
  }
  note("Provjeravam prijavljenog korisnika i tvrtku…");
  const context = await execute(tab, readEporezna, ["identity"]);
  if (context.oib !== prepared.oib) throw new UserNotice("ePorezna je otvorena za drugu tvrtku. Promijenite obveznika na portalu.");
  requireOib(context.oib);
  const identity = {portal: "eporezna", oib: context.oib, actorHash: await sha256(context.actor)};
  const reserved = await worker("reserve", {identity});
  if (reserved.cached) {
    showObservation(reserved.cached, true);
    note("Današnji uspješni uvid već je sačuvan. Portal nije ponovno pročitan.");
    return;
  }
  try {
    const raw = await execute(tab, readEporezna, ["details", {oib: context.oib, actor: context.actor}]);
    const value = {portal: raw.portal, oib: raw.oib, actorHash: await sha256(raw.actor),
      path: raw.path, rows: raw.rows, listRecognized: raw.listRecognized, emptyTableVisible: raw.emptyTableVisible, submitted: false};
    const saved = await worker("commit", {identity, lease: reserved.lease, value});
    showObservation(saved.last);
    note("Uvid je sačuvan u ovom pregledniku. Predaju potvrđuje službena potvrda.");
  } catch (error) {
    await worker("abort", {identity, lease: reserved.lease}).catch(() => {});
    throw error;
  }
}));
for (const [id, url] of [
  ["open-eporezna", PORTALS.eporezna], ["open-hzmo", PORTALS.hzmo], ["open-hzzo", PORTALS.hzzo],
]) $("" + id).addEventListener("click", () => task(async () => {
  await chrome.tabs.create({url});
}));
$("open-confirmation").addEventListener("click", () => task(async () => {
  let tab;
  try {
    tab = await activeTab(ALTORIA, ["/filings", "/epredaja", "/klijent/epredaja"]);
  } catch {
    if (prepared?.altoriaTabId) {
      const prior = await chrome.tabs.get(prepared.altoriaTabId).catch(() => null);
      if (prior?.url && new URL(prior.url).origin === ALTORIA && ["/filings", "/epredaja", "/klijent/epredaja"].includes(new URL(prior.url).pathname)) tab = prior;
    }
  }
  if (!tab) {
    await chrome.tabs.create({url: ALTORIA + "/filings"});
    note("U otvorenoj Altoriji ponovno pokrenite dodatak pa odaberite Priloži potvrdu.");
    return;
  }
  const result = await execute(tab, showAltoriaConfirmation, [prepared]);
  if (result?.visible !== true) throw new UserNotice("Obrazac za potvrdu nije vidljiv.");
  await chrome.tabs.update(tab.id, {active: true});
  note("Otvoren je izvorni obrazac za prilaganje potvrde u Altoriji. Provjerite podatke i priložite službenu datoteku.");
}));
$("theme").addEventListener("change", () => {
  const theme = $("theme").value;
  if (!["light", "wealth", "office", "dark"].includes(theme)) return;
  document.documentElement.dataset.theme = theme;
  chrome.storage.local.set({theme}).catch(() => note("Izgled nije spremljen.", true));
});
async function init() {
  const {theme} = await chrome.storage.local.get("theme");
  if (["light", "wealth", "office", "dark"].includes(theme)) {
    document.documentElement.dataset.theme = theme;
    $("theme").value = theme;
  }
  const state = await worker("state");
  if (state.prepared) {
    showPrepared(state.prepared);
    note("Sačuvan je kontekst posljednje pripreme. Za novo preuzimanje ponovno pripremite izvorni XML.");
  }
}
init().catch(() => note("Sačuvani kontekst nije dostupan. Ponovno pripremite XML u Altoriji.", true));
