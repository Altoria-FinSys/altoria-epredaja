# Altoria ePredaja

Altoria Filing System — hrvatski vođeni postupak za PDV i PDV-S, od postojećeg obračuna do službene potvrde. Izdanje 0.2.2 uključuje nativni V2 dashboard i prijenos izvornog XML-a u podržani ulaz obrasca ePorezne.

## Postupak

1. Otvorite **Altoria ePredaja**. Klijent vidi svoju tvrtku, a računovođa dopušteni portfelj. Radnik vidi samo dodijeljene tvrtke i izričito dopuštene vlastite knjige.
2. Odaberite hrvatski mjesec i godinu. Provjerite tvrtku, rok, iznose i prikazane zapreke. Postojeći obračuni i njihove provjere ostaju jedini izvor.
3. **Automatizirana predaja** otvara pregled. Potvrdite pregled tvrtke, razdoblja i iznosa te odaberite **Provjeri i pripremi prijenos**.
4. Otvorite dodatak iz iste Altorijine kartice. **Učitaj popis iz Altorije** prikazuje naziv tvrtke uz prijavu i preuzima OIB iz odabranog radnog prostora. **Provjeri i pripremi XML** provjerava ovlasti, izvore, službenu shemu, OIB, puni mjesec i otisak.
5. **Preuzmi XML** uvijek ostaje samostalna mogućnost. Datoteka čuva izvorne bajtove i naziv s obrascem, OIB-om i razdobljem.
6. Otvorite službenu ePoreznu, dovršite NIAS prijavu i odaberite istog obveznika. Otvorite PDV ili PDV-S → osnovni podaci.
7. Iz te kartice otvorite dodatak → **Prenesi XML u obrazac**. Dodatak ponovno traži aktualni XML od Altorije i uspoređuje otisak, tvrtku, vrstu i razdoblje. Prenosi datoteku u prepoznati službeni XML ulaz. Ne pritišće gumbe za potpis ili slanje.
8. Na službenom portalu pregledajte podatke, provedite provjeru i osobno dovršite potreban potpis/predaju uz postojeća službena ovlaštenja. Uloga u Altoriji sama po sebi nije ovlast ePorezne.
9. Preuzmite **PDF potvrde zaprimanja**. **Priloži potvrdu u Altoriji** vraća na točnu tvrtku i prijavu. Dashboard iz datoteke provjerava OIB, obrazac, razdoblje, identifikator, datum i stanje. Nakon pregleda potvrdite spremanje. Ponavljanje čuva jedan dokaz; ne stvara knjiženja.
10. Zasebno priložite **Predani XML iz ePorezne** uz tu potvrdu. XML iz izbornika „potvrda XML/PDF” može biti potpisani obrazac, a ne potvrda zaprimanja. Sustav te dvije vrste dokaza razlikuje i ne proglašava vlastiti pripremljeni XML dokazom predaje.

Ako dodatak nije dostupan ili portal promijeni svoj XML ulaz, upotrijebite **Preuzmi XML** i ručno ga uvezite u ePoreznu. Prijava se ne označava predanom samo zato što je preuzeta ili prenesena. Zaprimanje i završna porezna obrada zasebne su činjenice.

## Podaci i dopuštenja

Samo activeTab, scripting i storage. Nema trajnih dopuštenja za domene, pristupa kolačićima, lozinkama, PIN-u, certifikatima, skrivenih pozadinskih mrežnih zahtjeva, vanjskih poruka, telemetrije, modela ni CDN-a.

XML se privremeno obrađuje u memoriji. Chrome storage čuva samo dopuštene podatke pripreme: tvrtku, OIB, vrstu, razdoblje, otisak, vrijeme i provjerenu putanju izvorne kartice. Nova priprema i automatizirani prijenos zahtijevaju novi poslužiteljski pregled; promjena ovlasti, dodjele ili verzije zaustavlja tu radnju. Preuzimanje već pripremljene datoteke čuva iste provjerene izvorne bajtove. Dokumenti ostaju u Altorijinu postojećem spremištu i revizijskom tragu.

Opcionalni uspješni uvid u otvoreni popis ePorezne ograničen je na jednom u puna 24 sata po portalu/OIB-u/prikazanom korisniku. Neuspjeli ili neprepoznati uvid ne troši uspješni termin. To opažanje ne zamjenjuje potvrdu zaprimanja. Prijenos XML-a zasebna je korisnička radnja i ne koristi taj dnevni termin.

Bez otvorenog Chromea i korisnikove prijave nema pristupa portalu. NIAS, mobilna potvrda i potpis ostaju na službenom portalu. Odbijena/nečitljiva potvrda ne označava prijavu uspješnom. Učitavanje datoteke nije kriptografska potvrda autentičnosti; korisnik potvrđuje izvor dokumenta.

## HZMO i HZZO

Prečaci otvaraju službeni HZMO LANA i HZZO e-Zdravstveno. Njihov uvoz, čitanje i povezivanje potvrda nisu dio ovog izdanja. Prema odobrenom redoslijedu zasebni adapteri dolaze tek nakon kvalificirane produkcijske ePorezne; opseg prati ALT-273.

## Cloud provjere i distribucija

Svi razvojni, poslužiteljski i Chromium testovi rade na devlabu. Izolirani testovi koriste sintetičke portale i stvarne Chrome MV3/activeTab mehanizme. Zasebni opt-in test može provjeriti već pripremljene privatne XML datoteke izvan Git stabla, bez modelskih poziva.

    make -C extensions/efiling check-epredaja
    python extensions/efiling/tests/browser_qualification.py --output /owned/cloud/component
    python extensions/efiling/tests/active_tab_qualification.py --output /owned/cloud/legacy-transport
    python extensions/efiling/tests/transfer_qualification.py --output /owned/cloud/transfer
    python -m pytest tests/test_epredaja.py tests/test_epredaja_authority.py tests/test_epredaja_browser.py
    python tools/package_efiling_assistant.py --output /owned/cloud/altoria-epredaja-0.2.2.zip

Izolirani test ne dokazuje konačnu predaju na službenom portalu. Točan ZIP i dopuštenja moraju biti pregledani prije instalacije. Kandidat nije automatski instaliran ni objavljen u Chrome Web Storeu. Javni Store zahtijeva registraciju i Googleov pregled; nisu naručeni novi resursi niti plaćen račun trgovine. Produkcija koristi postojeće ljudske/GitOps provjere.

Izdanje 0.2.1 čita i povijesne oznake mjeseca MM.YYYY i MM-YYYY na postojećem popisu prijava. Prilagođava samo prikazne metapodatke; izvorni XML, porezno razdoblje i provjera otiska ostaju nepromijenjeni. Automatizirani prijenos koristi nativni pregled ePredaje i njegovu aktualnu poslužiteljsku provjeru; stari popis zadržava pripremu i samostalno preuzimanje.

Izdanje 0.2.2 prepoznaje prijavljenog korisnika i odabranu tvrtku i u starijem zaglavlju ePorezne. Za uvid otvorite **Obrasci → Pregled dostavljenih obrazaca**, zatim odaberite vrstu i razdoblje. Čita se samo otvoreni popis; pohranjeni nacrt ili nečitljiva tablica ne troši uspješni dnevni uvid. Razdoblje, vrijeme i službeno stanje ostaju prikazni metapodaci, bez automatskog označavanja predaje.

## 0.3.0 — kraći vođeni tijek

Altoriina ikona u alatnoj traci, tri jasna koraka i sklopivi podaci za provjeru.
Sva četiri izgleda imaju isti raspored. Font je lokalno priložen s licencom.
Izvorni XML, postojeći gumbi, provjere i dopuštenja ostaju isti.
Potpis i konačnu predaju potvrđuje ovlašteni korisnik na ePoreznoj.
Ovo izdanje samo po sebi nije objava u Chrome Web Storeu.
