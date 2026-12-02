# Politika privatnosti dodatka Altoria ePredaja

Vrijedi za verziju 0.3.0. Datum: 2. prosinca 2026.

**Pružatelj:** Altoria FinSys d.o.o., Ulica Viktora Cara Emina 14, 10000 Zagreb, Hrvatska. OIB: 59713860585. Kontakt: info@altoria.hr.

## Čemu služi dodatak

Dodatak korisniku prijavljenom u Altoriju pomaže prenijeti pripremljeni PDV ili PDV-S XML u prepoznati ulaz službene ePorezne i vratiti se na točnu prijavu za prilaganje službene potvrde. Ne potpisuje niti konačno predaje obrazac.

## Koji se podaci obrađuju

Na korisnikov zahtjev obrađuju se naziv tvrtke, OIB, vrsta obrasca, porezno razdoblje, izvorni XML i njegov SHA-256 otisak. XML može sadržavati financijske i identifikacijske podatke obveznika i sastavljača.

Pri odabranom uvidu u otvoreni popis ePorezne obrađuju se prikazani identitet korisnika i tvrtke te ograničeni metapodaci popisa prijava. Identitet korisnika za lokalno ograničenje učestalosti sprema se kao sažetak; to nije tvrdnja da su ostali podaci anonimni.

## Gdje se podaci nalaze

- Izvorni XML privremeno je u memoriji dodatka. Ne sprema se u Chrome storage.
- Chrome session storage čuva ograničene podatke pripreme: tvrtku, OIB, vrstu, razdoblje, otisak, vrijeme i provjerenu putanju izvorne kartice. Sačuvani kontekst prestaje se nuditi nakon 24 sata; nova priprema zamjenjuje prethodnu. Session storage traje do završetka pregledničke sesije.
- Chrome local storage čuva izbor izgleda te posljednji uspješni uvid i kratku rezervaciju radi sprječavanja ponavljanja. Ti se lokalni zapisi mogu ukloniti brisanjem podataka dodatka ili njegovim uklanjanjem; ovo izdanje ne provodi zasebno automatsko brisanje svih povijesnih ključeva.
- Dokumenti, obračuni i potvrde u Altoriji ostaju u postojećem tenant spremištu i revizijskom tragu prema ugovoru o usluzi i primjenjivim pravilima čuvanja. Dodatak ne mijenja te rokove.

## Prijenos podataka

Na korisnikov zahtjev izvorni se XML dohvaća iz postojeće Altorijine prijavljene kartice i prenosi u odabranu službenu karticu ePorezne nakon provjere tvrtke, razdoblja i otiska. Zahtjevi u Altorijinoj kartici koriste njezinu postojeću prijavu, kao i ručno preuzimanje.

Prilaganje službene potvrde i predanog XML-a odvija se u Altorijinu sučelju uz korisnikov pregled i potvrdu.

Dodatak ne šalje dokumente, upite ili odgovore AI modelima. Nema oglasne analitike, telemetrije ni prodaje podataka. Google Chrome i službeni porezni portal imaju vlastite zasebne uvjete i pravila privatnosti.

## Dopuštenja i granice

- **activeTab:** privremeni pristup odabranoj kartici nakon korisnikove radnje.
- **scripting:** provjera podržanog prikaza i prijenos datoteke u prepoznati ulaz.
- **storage:** navedeni ograničeni lokalni podaci pripreme, uvida i izgleda.

Nema trajnih host dopuštenja, pristupa kolačićima, lozinkama, PIN-u, certifikatu ili njegovu privatnom ključu. Nema pristupa privatnim razgovorima. NIAS, mobilna potvrda, elektronički potpis i konačna predaja ostaju na službenom portalu.

## Vaš izbor i kontakt

XML možete preuzeti i predati samostalno. Ako ne pokrenete dodatak i niste prijavljeni na portal, dodatak ne pristupa portalu. Za pitanja o obradi podataka ili ostvarivanju prava javite se na info@altoria.hr. Brisanje lokalnih podataka dodatka ne briše računovodstvene dokumente i revizijske dokaze koji se moraju čuvati u Altoriji.


## Ograničena uporaba podataka

Podatke koje obrađuje Altoria ePredaja koristimo u skladu s odredbama ograničene uporabe (Limited Use) [Pravila o korisničkim podacima Chrome Web Storea](https://developer.chrome.com/docs/webstore/program-policies/policies): samo za opisanu funkciju dodatka i njezino sigurno izvođenje. Ne koriste se za oglašavanje, prodaju podataka ili učenje AI modela.

Na korisnikov zahtjev provjerava se i adresa (URL) trenutačne podržane kartice radi provjere izvora i sigurnog nastavka. Dodatak nema pristup općoj povijesti pregledavanja niti je prikuplja. Uvid ostaje ograničen na podržanu karticu koju korisnik odabere.
