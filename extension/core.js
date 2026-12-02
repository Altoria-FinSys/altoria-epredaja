export class EfilingError extends Error {}
export const ALTORIA = "https://cockpit.altoria.hr";
export const PORTALS = Object.freeze({
  eporezna: "https://upo.porezna-uprava.hr/",
  hzmo: "https://lana.mirovinsko.hr/login/index",
  hzzo: "https://ezdravstveno.hzzo.hr/PoslovniPortal/Pocetna.aspx",
});
export const DAY_MS = 86_400_000;
export const LEASE_MS = 90_000;
export const MAX_XML_BYTES = 1_048_576;
const SCHEMAS = Object.freeze({
  PDV: ["ObrazacPDV", "http://e-porezna.porezna-uprava.hr/sheme/zahtjevi/ObrazacPDV/v11-0"],
  "PDV-S": ["ObrazacPDVS", "http://e-porezna.porezna-uprava.hr/sheme/zahtjevi/ObrazacPDVS/v1-0"],
});
export function requireOib(value) {
  if (typeof value !== "string" || !/^[0-9]{11}$/.test(value)) {
    throw new EfilingError("Upišite OIB tvrtke s 11 znamenki.");
  }
  let rest = 10;
  for (const digit of value.slice(0, 10)) rest = ((rest + Number(digit)) % 10 || 10) * 2 % 11;
  if ((11 - rest) % 10 !== Number(value[10])) throw new EfilingError("Kontrolna znamenka OIB-a nije ispravna.");
  return value;
}
export function requirePeriod(value) {
  if (typeof value !== "string" || !/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(value)) {
    throw new EfilingError("Odaberite valjan mjesec i godinu.");
  }
  return value;
}
export function requireSelection(value) {
  if (!value || !SCHEMAS[value.kind] || typeof value.id !== "string" ||
      !/^[1-9][0-9]{0,11}$/.test(value.id)) throw new EfilingError("Ponovno odaberite prijavu iz Altorije.");
  const result = {id: value.id, kind: value.kind, period: requirePeriod(value.period)};
  if (value.endpoint != null) {
    if (typeof value.companyToken !== "string" || !/^[0-9a-f]{12}$/.test(value.companyToken) ||
        value.endpoint !== "/epredaja/" + value.companyToken + "/prijave/" + value.id + "/xml") {
      throw new EfilingError("Putanja prijave nije vezana uz odabranu tvrtku.");
    }
    result.endpoint = value.endpoint;
    result.companyToken = value.companyToken;
  }
  return result;
}
export function allowedPage(url, origin, path) {
  try {
    const u = new URL(url);
    return u.origin === origin && !u.username && !u.password && u.pathname === path;
  } catch { return false; }
}
export async function sha256(text) {
  const bytes = typeof text === "string" ? new TextEncoder().encode(text) : text;
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))]
    .map(v => v.toString(16).padStart(2, "0")).join("");
}
export function parseFilingXml(xml, selection, expectedOib) {
  const chosen = requireSelection(selection);
  requireOib(expectedOib);
  if (typeof xml !== "string" || new TextEncoder().encode(xml).length > MAX_XML_BYTES ||
      /<!DOCTYPE|<!ENTITY/i.test(xml)) throw new EfilingError("Datoteka nije podržani izvorni XML obrasca.");
  const document = new DOMParser().parseFromString(xml.replace(/^\uFEFF/, ""), "application/xml");
  if (document.querySelector("parsererror")) throw new EfilingError("XML obrasca nije čitljiv.");
  const root = document.documentElement;
  const [name, ns] = SCHEMAS[chosen.kind];
  if (root.localName !== name || root.namespaceURI !== ns) {
    throw new EfilingError("Vrsta ili službena shema XML-a ne odgovara odabranoj prijavi.");
  }
  function child(parent, local) {
    const found = [...parent.children].filter(n => n.localName === local && n.namespaceURI === ns);
    if (found.length !== 1) throw new EfilingError("Zaglavlje XML-a nije jednoznačno.");
    return found[0];
  }
  const header = child(root, "Zaglavlje");
  const party = child(header, "Obveznik");
  const oib = child(party, "OIB").textContent.trim();
  if (oib !== expectedOib) throw new EfilingError("XML pripada drugoj tvrtki. Provjerite radni prostor u Altoriji.");
  const dates = child(header, "Razdoblje");
  const from = child(dates, "DatumOd").textContent.trim();
  const until = child(dates, "DatumDo").textContent.trim();
  const [year, month] = chosen.period.split("-").map(Number);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (from !== chosen.period + "-01" || until !== chosen.period + "-" + String(last).padStart(2, "0")) {
    throw new EfilingError("XML ne obuhvaća cijelo odabrano mjesečno razdoblje.");
  }
  const company = child(party, "Naziv").textContent.trim();
  if (!company || company.length > 240) throw new EfilingError("Nedostaje naziv obveznika u XML-u.");
  child(root, "Tijelo");
  return {id: chosen.id, kind: chosen.kind, period: chosen.period, oib, company, from, until};
}
export function requirePrepared(value) {
  if (!value || value.version !== 1 || !/^[0-9a-f]{64}$/.test(value.sha256) ||
      typeof value.company !== "string" || !value.company || value.company.length > 240 ||
      !Number.isSafeInteger(value.createdMs) || value.createdMs <= 0 ||
      !Number.isSafeInteger(value.altoriaTabId) || value.altoriaTabId <= 0) {
    throw new EfilingError("Ponovno pripremite izvorni XML u Altoriji.");
  }
  requireSelection(value);
  requireOib(value.oib);
  return value;
}
export function observationKey(value) {
  requireOib(value.oib);
  if (value.portal !== "eporezna" || !/^[0-9a-f]{64}$/.test(value.actorHash)) {
    throw new EfilingError("Nije potvrđen prijavljeni korisnik i tvrtka.");
  }
  return "eporezna.v1." + value.oib + "." + value.actorHash;
}
export function readWindow(last, now) {
  if (!Number.isSafeInteger(now) || now <= 0) throw new EfilingError("Vrijeme preglednika nije valjano.");
  if (last == null) return {allowed: true};
  if (!Number.isSafeInteger(last.successMs) || last.successMs <= 0 || last.successMs > now) {
    throw new EfilingError("Vrijeme prethodnog uvida nije valjano. Provjerite sat uređaja.");
  }
  return {allowed: now - last.successMs >= DAY_MS, nextMs: last.successMs + DAY_MS};
}
export function validateObservation(value, expected) {
  if (value?.listRecognized !== true) {
    throw new EfilingError("Otvorite pregled obrazaca u ePoreznoj. Ovaj prikaz nije pročitan i dnevni uvid nije potrošen.");
  }
  if (!value || value.portal !== "eporezna" || value.oib !== expected.oib ||
      value.actorHash !== expected.actorHash || value.submitted !== false ||
      typeof value.path !== "string" || !value.path.startsWith("/") ||
      value.path.length > 240 || /[?#]/.test(value.path) ||
      !Array.isArray(value.rows) || value.rows.length > 20) {
    throw new EfilingError("Uvid je promijenio tvrtku, korisnika ili podržani prikaz.");
  }
  const columns = new Set(["vrsta", "razdoblje", "stanje", "zaprimljeno"]);
  const rows = value.rows.map(row => {
    if (!row || Array.isArray(row) || typeof row !== "object") throw new EfilingError("Popis portala nije čitljiv.");
    const pairs = Object.entries(row);
    if (!pairs.length || pairs.some(([k, v]) => !columns.has(k) || typeof v !== "string" || v.length > 160)) {
      throw new EfilingError("Popis portala sadrži nepodržana polja.");
    }
    return Object.fromEntries(pairs);
  });
  return {portal: "eporezna", oib: value.oib, actorHash: value.actorHash,
    path: value.path, rows, listRecognized: true, submitted: false, emptyTableVisible: value.emptyTableVisible === true};
}
