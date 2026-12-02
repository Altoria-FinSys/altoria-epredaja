// These functions are serialized into the active tab's isolated world.
// They do not read credential values, click portal controls or submit forms.
export function readAltoriaFilings() {
  if (location.origin !== "https://cockpit.altoria.hr" || !["/filings", "/epredaja", "/klijent/epredaja"].includes(location.pathname)) {
    throw new Error("Otvorite PDV i prijave u prijavljenoj Altoriji.");
  }
  if (!document.querySelector('a[href="/logout"]')) throw new Error("Najprije se prijavite u Altoriju.");
  const rows = [...document.querySelectorAll("section[data-filing-id][data-filing-kind][data-filing-period]")];
  if (rows.length > 200) throw new Error("Suženi popis prijava nije podržan.");
  const found = rows.filter(n => ["PDV", "PDV-S"].includes(n.dataset.filingKind)).map(n => {
    const id = n.dataset.filingId;
    const link = n.querySelector('a[href="/filings/' + id + '/download"]');
    const endpoint = n.dataset.filingDownload;
    const extra = endpoint ? {endpoint, companyToken: n.dataset.companyToken, oib: n.dataset.companyOib, companyLabel: n.dataset.companyName} : {};
    // Historical SSR records can use MM.YYYY or MM-YYYY. Adapt metadata only.
    const period = location.pathname === "/filings" ?
      n.dataset.filingPeriod.replace(/^(0[1-9]|1[0-2])[.-](20[0-9]{2})$/, "$2-$1") : n.dataset.filingPeriod;
    return {id, kind: n.dataset.filingKind, period,
      downloadableLink: !!link || (!!endpoint && n.dataset.filingState === "ready"), selected: n.dataset.epredajaSelected === "true", ...extra};
  });
  const unique = new Set(found.map(r => [r.companyToken || "", r.id].join(":")));
  if (unique.size !== found.length) throw new Error("Popis prijava nije jednoznačan.");
  return found.sort((a, b) => Number(b.selected) - Number(a.selected));
}
export async function fetchAltoriaFiling(selection) {
  if (location.origin !== "https://cockpit.altoria.hr" || !["/filings", "/epredaja", "/klijent/epredaja"].includes(location.pathname) ||
      !document.querySelector('a[href="/logout"]')) throw new Error("Prijava ili radni prostor u Altoriji promijenjeni su.");
  if (!selection || !/^[1-9][0-9]{0,11}$/.test(selection.id) ||
      !["PDV", "PDV-S"].includes(selection.kind) || !/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(selection.period)) {
    throw new Error("Odabir prijave nije valjan.");
  }
  const nodes = [...document.querySelectorAll("section[data-filing-id]")].filter(n => {
    const currentPeriod = location.pathname === "/filings" ?
      n.dataset.filingPeriod.replace(/^(0[1-9]|1[0-2])[.-](20[0-9]{2})$/, "$2-$1") : n.dataset.filingPeriod;
    return n.dataset.filingId === selection.id && n.dataset.filingKind === selection.kind &&
      currentPeriod === selection.period && (!selection.companyToken || n.dataset.companyToken === selection.companyToken);
  });
  const endpoint = selection.endpoint || "/filings/" + selection.id + "/download";
  if (selection.endpoint && (!/^[0-9a-f]{12}$/.test(selection.companyToken || "") ||
      endpoint !== "/epredaja/" + selection.companyToken + "/prijave/" + selection.id + "/xml")) {
    throw new Error("Putanja prijave ne odgovara tvrtki.");
  }
  if (nodes.length !== 1 || (selection.endpoint ?
      nodes[0].dataset.filingDownload !== endpoint :
      !nodes[0].querySelector('a[href="/filings/' + selection.id + '/download"]'))) {
    throw new Error("Prijava nije dostupna u ovom radnom prostoru.");
  }
  const response = await fetch(endpoint + (selection.endpoint ? "?purpose=transfer" : ""), {
    method: "GET", credentials: "same-origin", redirect: "error", cache: "no-store",
    signal: AbortSignal.timeout(120000), headers: {Accept: "application/xml"},
  });
  if (!response.ok) throw new Error("Altoria nije izdala obrazac. Otvorite prijavu i riješite prikazane provjere.");
  if (!/^application\/xml(?:;|$)/i.test(response.headers.get("Content-Type") || "")) {
    throw new Error("Sesija je istekla ili poslužitelj nije vratio XML.");
  }
  const reader = response.body.getReader();
  const parts = [];
  let size = 0;
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 1048576) throw new Error("XML prelazi podržanu veličinu.");
      parts.push(value);
    }
  } finally { await reader.cancel(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) { bytes.set(part, offset); offset += part.byteLength; }
  return new TextDecoder("utf-8", {fatal: true, ignoreBOM: true}).decode(bytes);
}
export async function readEporezna(mode, expected) {
  if (!["https://upo.porezna-uprava.hr", "https://e-porezna.porezna-uprava.hr"].includes(location.origin)) {
    throw new Error("Otvorite službenu ePoreznu i dovršite NIAS prijavu.");
  }
  if (!["identity", "details", "transfer"].includes(mode)) throw new Error("Nepodržan način uvida.");
  if (document.querySelector('input[type="password"]')) throw new Error("Najprije dovršite prijavu na službenom portalu.");
  const compact = v => (v || "").replace(/\s+/g, " ").trim();
  const roots = [...document.querySelectorAll('header, nav, app-header, [role="banner"]')];
  const candidates = new Map();
  for (const container of roots) {
    if (!container.getClientRects().length) continue;
    const lines = container.innerText.split(/\r?\n/).map(compact).filter(Boolean);
    for (let index = 0; index < lines.length; index++) {
      const match = lines[index].match(/^(.{3,200}?)\s*\(\s*([0-9]{11})\s*\)$/u);
      if (!match || index === 0) continue;
      const actor = lines[index - 1].replace(/[\uE000-\uF8FF]/g, "").trim();
      if (actor.length < 5 || actor.length > 180 || !/\p{L}+\s+\p{L}+/u.test(actor)) continue;
      const identity = {oib: match[2], actor, company: match[1]};
      candidates.set([identity.oib, identity.actor].join("|"), identity);
    }
  }
  // The legacy ASP.NET portal uses a div topbar, not a semantic header.
  // Read only its displayed authentication controls, never body text or hidden data.
  let legacySignedIn = false;
  if (location.origin === "https://e-porezna.porezna-uprava.hr") {
    const bars = [...document.querySelectorAll("div.header .topbar ul.loginbar")]
      .filter(n => n.getClientRects().length);
    if (bars.length > 1) throw new Error("Prijava na portalu nije jednoznačna.");
    if (bars.length === 1) {
      const shown = selector => [...bars[0].querySelectorAll(selector)]
        .filter(n => n.getClientRects().length);
      const people = shown("#ctl00_ctl00_liImePrezime > .topbarDropdown > a.dropdown-toggle");
      const companies = shown("#ctl00_ctl00_liBusinessSubject > .topbarDropdown > a.dropdown-toggle");
      const logouts = shown("#ctl00_ctl00_hlogout");
      if (people.length !== 1 || companies.length !== 1 || logouts.length !== 1 ||
          !/^odjava$/iu.test(compact(logouts[0].innerText))) {
        throw new Error("Prijavljeni korisnik i tvrtka nisu jednoznačno prikazani.");
      }
      const clean = node => compact(node.innerText.replace(/[\uE000-\uF8FF]/g, ""));
      const actor = clean(people[0]);
      const match = clean(companies[0]).match(/^(.{3,200}?)\s*\(\s*([0-9]{11})\s*\)$/u);
      if (!match || actor.length < 5 || actor.length > 180 || !/\p{L}+\s+\p{L}+/u.test(actor)) {
        throw new Error("Prijavljeni korisnik i tvrtka nisu jednoznačno prikazani.");
      }
      const identity = {oib: match[2], actor, company: match[1]};
      candidates.set([identity.oib, identity.actor].join("|"), identity);
      legacySignedIn = true;
    }
  }
  if (candidates.size !== 1 ||
      (!legacySignedIn && !/odjava/i.test(roots.map(n => n.innerText).join(" ")))) {
    throw new Error("Prijavljeni korisnik i tvrtka nisu jednoznačno prikazani.");
  }
  const identity = [...candidates.values()][0];
  const path = location.pathname;
  if (path.length > 240) throw new Error("Putanja portala nije podržana.");
  if (mode === "identity") return {portal: "eporezna", ...identity, path};
  if (!expected || expected.oib !== identity.oib || expected.actor !== identity.actor) {
    throw new Error("Tvrtka ili prijavljeni korisnik promijenjeni su tijekom uvida.");
  }
  if (mode === "transfer") {
    const transfer = expected.transfer;
    const paths = {PDV: /^\/obrasci\/pdv\/zaglavlje$/, "PDV-S": /^\/obrasci\/(pdv-s|pdvs)\/zaglavlje$/};
    if (!transfer || !paths[transfer.kind]?.test(path) ||
        typeof transfer.xml !== "string" || new TextEncoder().encode(transfer.xml).length > 1048576 ||
        /<!DOCTYPE|<!ENTITY/i.test(transfer.xml)) {
      throw new Error("Otvorite početnu stranicu odgovarajućeg PDV ili PDV-S obrasca.");
    }
    const xmlDocument = new DOMParser().parseFromString(transfer.xml.replace(/^\uFEFF/, ""), "application/xml");
    if (xmlDocument.querySelector("parsererror")) throw new Error("XML nije čitljiv.");
    const root = xmlDocument.documentElement;
    const expectedRoot = transfer.kind === "PDV" ? "ObrazacPDV" : "ObrazacPDVS";
    const namespace = transfer.kind === "PDV" ?
      "http://e-porezna.porezna-uprava.hr/sheme/zahtjevi/ObrazacPDV/v11-0" :
      "http://e-porezna.porezna-uprava.hr/sheme/zahtjevi/ObrazacPDVS/v1-0";
    if (root.localName !== expectedRoot || root.namespaceURI !== namespace) throw new Error("Službena shema XML-a ne odgovara obrascu.");
    function child(parent, name) {
      const values = [...parent.children].filter(n => n.localName === name && n.namespaceURI === namespace);
      if (values.length !== 1) throw new Error("Zaglavlje XML-a nije jednoznačno.");
      return values[0];
    }
    const header = child(root, "Zaglavlje"), party = child(header, "Obveznik"), period = child(header, "Razdoblje");
    if (child(party, "OIB").textContent.trim() !== identity.oib ||
        child(period, "DatumOd").textContent.trim() !== transfer.from ||
        child(period, "DatumDo").textContent.trim() !== transfer.until) {
      throw new Error("XML ne odgovara tvrtki i razdoblju pripremljenom u Altoriji.");
    }
    const bytes = new TextEncoder().encode(transfer.xml);
    const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map(n => n.toString(16).padStart(2,"0")).join("");
    if (hash !== transfer.sha256) throw new Error("Verzija izvornog XML-a promijenjena je.");
    const latestIdentity = await readEporezna("identity");
    if (latestIdentity.oib !== identity.oib || latestIdentity.actor !== identity.actor) {
      throw new Error("Prijava je promijenjena tijekom prijenosa.");
    }
    const inputs = [...document.querySelectorAll('input[type="file"][data-testid="file-upload-input"]')].filter(n => n.accept.split(",").map(v=>v.trim()).includes(".xml"));
    if (inputs.length !== 1) throw new Error("XML ulaz više nije prepoznat. Upotrijebite preuzeti XML.");
    const input = inputs[0];
    if (input.dataset.altoriaFilingHash === hash && input.files?.length === 1) return {delivered:true, repeated:true, submitted:false, oib:identity.oib, sha256:hash};
    const files = new DataTransfer();
    files.items.add(new File([bytes], transfer.kind + "_" + identity.oib + "_" + transfer.period + ".xml", {type:"application/xml"}));
    input.files = files.files;
    input.dispatchEvent(new Event("change", {bubbles:true}));
    input.dataset.altoriaFilingHash = hash;
    return {delivered:true, repeated:false, submitted:false, oib:identity.oib, sha256:hash};
  }
  const aliases = {
    "vrsta obrasca": "vrsta", "obrazac": "vrsta", "vrsta": "vrsta",
    "razdoblje": "razdoblje", "razdoblje obrasca": "razdoblje",
    "status": "stanje", "stanje": "stanje", "stanje obrasca": "stanje",
    "datum zaprimanja": "zaprimljeno", "zaprimljeno": "zaprimljeno",
    "datum/vrijeme": "zaprimljeno", "period od": "_od", "period do": "_do",
  };
  const rows = [];
  let listRecognized = false;
  let emptyTableVisible = false;
  for (const table of document.querySelectorAll("table")) {
    if (!table.getClientRects().length) continue;
    const headings = [...table.querySelectorAll("thead th")].map(n => aliases[compact(n.textContent).toLocaleLowerCase("hr")]);
    const known = headings.filter(Boolean);
    if (!headings.includes("stanje") || headings.length > 20 ||
        new Set(known).size !== known.length ||
        !headings.some(key => key === "vrsta" || key === "razdoblje")) continue;
    let recognized = false;
    for (const row of table.querySelectorAll("tbody tr")) {
      if (!row.getClientRects().length) continue;
      const cells = [...row.querySelectorAll("td")];
      if (cells.length === 1 && cells[0].colSpan === headings.length &&
          compact(cells[0].textContent) === "Ne postoje zapisi.") {
        emptyTableVisible = true;
        recognized = true;
        continue;
      }
      if (cells.length !== headings.length || cells.some(n => n.colSpan !== 1)) continue;
      const result = {};
      headings.forEach((key, i) => {
        if (key && !key.startsWith("_")) result[key] = compact(cells[i].textContent).slice(0, 160);
      });
      const from = headings.indexOf("_od"), until = headings.indexOf("_do");
      if (from >= 0 && until >= 0) {
        result.razdoblje = (compact(cells[from].textContent) + " – " +
          compact(cells[until].textContent)).slice(0, 160);
      }
      if (Object.keys(result).length) { rows.push(result); recognized = true; }
      if (rows.length >= 20) break;
    }
    listRecognized = listRecognized || recognized;
    if (rows.length >= 20) break;
  }
  return {portal: "eporezna", ...identity, path, rows, listRecognized, emptyTableVisible, submitted: false};
}

export function showAltoriaConfirmation(expected) {
  if (location.origin !== "https://cockpit.altoria.hr" || !["/filings", "/epredaja", "/klijent/epredaja"].includes(location.pathname) ||
      !document.querySelector('a[href="/logout"]')) throw new Error("Otvorite prijavljenu Altoriju → PDV i prijave.");
  if (location.pathname !== "/filings") {
    if (!expected) throw new Error("Ponovno pripremite prijavu iz Altorije.");
    const rows = [...document.querySelectorAll("section[data-filing-id]")].filter(n =>
      n.dataset.filingId === expected.id && n.dataset.filingKind === expected.kind &&
      n.dataset.filingPeriod === expected.period && n.dataset.companyOib === expected.oib &&
      n.dataset.filingSha256 === expected.sha256);
    if (rows.length !== 1) throw new Error("Prijava ili tvrtka promijenjena je u Altoriji.");
    const detail = rows[0].querySelector("[data-guide]"), input = rows[0].querySelector("[data-receipt-file]");
    if (!detail || !input) throw new Error("Prilaganje potvrde nije dostupno za ovu prijavu.");
    detail.open = true; input.scrollIntoView({block:"center", behavior:"auto"}); input.focus();
    return {visible:true};
  }
  const choices = document.querySelectorAll('[data-filing-workflow-choice="other"]');
  const target = document.getElementById("filing-other-confirmation");
  if (choices.length !== 1 || !target) throw new Error("Putanja do potvrde više nije podržana.");
  choices[0].click();
  if (target.hidden || target.closest("[hidden]")) throw new Error("Obrazac za potvrdu nije vidljiv.");
  target.scrollIntoView({block: "start", behavior: "auto"});
  const heading = target.querySelector("h2");
  if (heading) { heading.tabIndex = -1; heading.focus({preventScroll: true}); }
  return {visible: true};
}
