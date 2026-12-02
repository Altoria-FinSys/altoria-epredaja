# Altoria ePredaja

PDV i PDV-S: od pripremljenog obrasca do sačuvane službene potvrde, u tri jasna koraka.

![Altoria ePredaja — tri koraka uz demonstracijske podatke](store/store-screenshot-1280x800.png)

1. **Priprema u Altoriji.** Odaberite tvrtku i razdoblje, pregledajte iznose i zapreke.
2. **Prijenos u ePoreznu.** Dodatak provjerava tvrtku, OIB, razdoblje i izvornu datoteku. Vi dovršavate službenu prijavu, pregled i potpis.
3. **Potvrda u Altoriji.** Sačuvajte službenu potvrdu zaprimanja uz prijavu.

Za rad je potreban postojeći Altoria račun i odgovarajuće ovlaštenje na službenom portalu. Ovlast u Altoriji ne zamjenjuje službenu ovlast ePorezne.

## Instalacija

Preuzmite točan paket iz odjeljka **Releases**. Verzija je **0.3.0**, a SHA-256:

    970c5a8cbae0a1d170c584789b665e2aae57eab914b43eeb1b6f74e9d91071f6

Javni ZIP omogućuje ručnu instalaciju: raspakirajte ga, otvorite chrome://extensions, uključite razvojni način i odaberite **Učitaj raspakirano**. Odaberite mapu koja sadrži manifest.json.

Javni ZIP nije isto što i objava u Chrome Web Storeu. Poveznica na trgovinu dodaje se tek nakon završene registracije i Googleova odobrenja.

## Vaši podaci

Dodatak radi na odabranoj kartici kada ga pokrenete. Ne traži trajni pristup svim stranicama. Nema pristupa lozinkama, PIN-u ili privatnom ključu certifikata. XML se obrađuje u memoriji; ne sprema se u Chrome storage i ne šalje se AI modelima.

[Politika privatnosti](PRIVACY.md) · [Prijava sigurnosnog propusta](SECURITY.md)

## Siguran nastavak

**Preuzmi XML** uvijek ostaje samostalna mogućnost ako portal promijeni svoj ulaz. Preuzimanje ili prijenos ne označavaju prijavu predanom. Potpis i završnu predaju potvrđuje ovlašteni korisnik na službenom portalu.

Ovo izdanje podržava PDV i PDV-S. HZMO i HZZO trenutačno imaju samo navigacijske prečace.

## Za razvojne timove

Mapa extension sadrži točno 14 datoteka pregledanog paketa. Ovaj repozitorij sadrži samo preglednički dodatak i javnu dokumentaciju. Poslužiteljski kod računovodstvene platforme, podaci tvrtki i vjerodajnice nisu dio distribucije.

© 2026 Altoria FinSys d.o.o. Prava nad komercijalnim proizvodom ostaju nositelju. Priloženi font Outfit ima zasebnu OFL licencu u extension/fonts/OFL.txt.
