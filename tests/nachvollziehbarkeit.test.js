// Nachvollziehbarkeit: Quellen je Zahl, Glossar-Verlinkung, Disclaimer —
// Ticket #2.9, Testdesign Stage 3 T9.1–T9.6 (FR-017, FR-018, NFR-002/003,
// C-002/003). Fixture-Modelle stehen in dieser Testdatei (Design §8).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

import { berechneTransfer } from '../public/src/engines/transfer.js';
import { berechneLaufendeKosten } from '../public/src/engines/laufende-kosten.js';
import { berechnePflegeheim } from '../public/src/engines/pflegeheim.js';
import { berechneEL } from '../public/src/engines/el.js';
import { berechneBeteiligung } from '../public/src/engines/beteiligung.js';
import { berechneVergleich } from '../public/src/engines/prognose.js';
import {
  formatiereQuellenAusweis,
  erstelleQuellenAusweis,
  ergaenzeQuellenAusweis,
  dedupliziereAusweise,
} from '../public/src/ui/quellen.js';
import {
  TERMINOLOGIE,
  GLOSSAR_SEITE,
  glossarAnkerUrl,
  erstelleGlossarLink,
  erstelleBegriffsLinks,
} from '../public/src/ui/terminologie.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const PUBLIC = path.join(ROOT, 'public');

const BE_TAGESTAXE = [
  180.55, 182.7, 196.6, 203.55, 203.55, 203.55, 203.55, 203.55, 203.55,
  203.55, 203.55, 203.55,
];
const OKP = [9.6, 19.2, 28.8, 38.4, 48, 57.6, 67.2, 76.8, 86.4, 96, 105.6, 115.2];

function beModell() {
  return {
    kanton: 'BE',
    name: 'Bern',
    modellVersion: '2026-12-16',
    stichtag: '2026-01-01',
    parameter: {
      erbSchenkungsSteuer: {
        nachkommenBefreit: true,
        bemessung: 'amtlicher-wert',
        quelle: 'Art. 9 ESchG BE (Testquelle)',
        stand: '2026-12-16',
      },
      gemischteSchenkung: {
        bemessung: 'differenz-amtlicher-wert',
        vermutungProzent: 25,
        quelle: 'TaxInfo BE zu Art. 8/15 ESchG (Testquelle)',
        stand: '2026-12-16',
      },
      handaenderungssteuer: {
        erhoben: true,
        satzProzent: 1.8,
        nachkommenBefreit: true,
        erbgangBefreit: true,
        bemessung: 'gegenleistung',
        quelle: 'Art. 6/11 HStG BE (Testquelle)',
        stand: '2026-12-16',
      },
      grundstueckgewinnsteuer: {
        aufschub: 'vollstaendig',
        quelle: 'BGer 9C_271/2025 (Testquelle)',
        stand: '2026-12',
      },
      liegenschaftssteuer: {
        status: 'fakultativ-gemeinde',
        annahmePromille: 1.0,
        basis: 'verkehrswert',
        quelle: 'Testquelle Liegenschaftssteuer BE (Modellannahme)',
        stand: '2026-12-16',
      },
      vermoegenssteuerGrenzsatz: {
        promille: 3.0,
        basis: 'steuerwert-minus-hypothek',
        quelle: 'Testquelle Vermögenssteuer-Grenzsatz BE (Modellannahme)',
        stand: '2026-12-16',
      },
      elTagestaxeHoechstbetrag: {
        art: 'je-pflegestufe',
        werte: [...BE_TAGESTAXE],
        quelle: 'Testquelle EL-Tagestaxe BE',
        stand: '2025',
      },
      persoenlicheAuslagen: {
        chfMonat: 320,
        annahme: true,
        quelle: 'Testquelle persönliche Auslagen BE (Modellannahme)',
        stand: '2026-12-16',
      },
      vermoegensverzehrImHeim: {
        faktor: '1/5',
        annahme: true,
        quelle: 'Testquelle Vermögensverzehr BE (Modellannahme)',
        stand: '2026-12-16',
      },
    },
  };
}

function bundModell() {
  return {
    bereich: 'bund',
    modellVersion: '2026-12-16',
    stichtag: '2026-01-01',
    parameter: {
      okpPlateaus: {
        werteChfTag: [...OKP],
        quelle: 'Testquelle OKP-Plateaus',
        stand: '2026-12-16',
      },
      eigenanteilMaxChfTag: {
        chfTag: 23,
        quelle: 'Testquelle Eigenanteil-Deckel',
        stand: '2026-12-16',
      },
      eigenanteilAnteil: {
        anteil: 0.2,
        quelle: 'Testquelle Eigenanteil-Anteil',
        stand: '2026-12-16',
      },
      anerkanntePflegekostenFaktor: {
        faktor: 2.0,
        annahme: true,
        quelle: 'Testquelle Pflegekosten-Faktor (Modellannahme)',
        stand: '2026-12-16',
      },
      eigenmietwertEnde: {
        datum: '2029-01-01',
        quelle: 'Testquelle Eigenmietwert-Ende',
        stand: '2026-12-16',
      },
      eigenmietwertProzentsatz: {
        prozent: 3.0,
        grenzsteuersatzProzent: 20,
        basis: 'verkehrswert',
        annahme: true,
        quelle: 'Testquelle Eigenmietwert-Prozentsatz (Modellannahme)',
        stand: '2026-12-16',
      },
      unterhaltsVersicherungsPauschale: {
        chfJahr: 6000,
        annahme: true,
        quelle: 'Testquelle Unterhalts-/Versicherungspauschale (Modellannahme)',
        stand: '2026-12-16',
      },
      elFreibetragChf: {
        chf: 30000,
        quelle: 'Testquelle EL-Freibetrag',
        stand: '2026-12-16',
      },
      vermoegensschwelleChf: {
        chf: 100000,
        quelle: 'Testquelle Vermögensschwelle',
        stand: '2026-12-16',
      },
      vermoegensverzehrObergrenze: {
        faktor: '1/5',
        quelle: 'Testquelle Vermögensverzehr-Obergrenze',
        stand: '2026-12-16',
      },
      elLiegenschaftFreibetragChf: {
        chf: 112500,
        quelle: 'Art. 11 Abs. 1 lit. c ELG (SR 831.30) Testquelle',
        stand: '2026-01-01',
      },
      elHeimeintrittBewohnung: {
        regel: 'Ab dem Eintrittsjahr gilt die Liegenschaft als nicht mehr bewohnt',
        annahme: true,
        quelle: 'Art. 9a Abs. 2 und Art. 11 Abs. 1 lit. c ELG (SR 831.30) Testquelle',
        stand: '2026-01-01',
      },
      kvgPraemieDefault: {
        chfJahr: 5000,
        chfMonat: 5000 / 12,
        annahme: true,
        quelle: 'Testquelle KVG-Prämien-Default (Modellannahme)',
        stand: '2026-12-16',
      },
      elAnmeldungFrist: {
        monate: 6,
        quelle: 'Art. 12 Abs. 2 ELG (Testquelle)',
        stand: '2026-12-16',
      },
      elRueckerstattung: {
        jahre: 10,
        nachlassFreibetragChf: 40000,
        quelle: 'Art. 16a/16b ELG (Testquelle)',
        stand: '2026-12-16',
      },
    },
  };
}

function eingabe(extra = {}) {
  return {
    kanton: 'BE',
    liegenschaft: {
      verkehrswertChf: 800000,
      steuerwertChf: 500000,
      hypothekChf: 200000,
    },
    weg: 'gemischte-schenkung',
    uebertragung: { jahr: 2029, gegenleistungChf: 400000 },
    heimEintritt: { jahr: 2028 },
    erbfall: { jahr: 2028 + 5 - 1 },
    konstellation: { beziehung: 'direktes-kind', zivilstand: 'verwitwet' },
    finanz: {
      ahvIvRenteChfJahr: 25000,
      pkRenteChfJahr: 20000,
      uebrigesReinvermoegenChf: 10000,
    },
    nutzung: { form: 'selbstbewohnt', wohnrecht: 'keins' },
    annahmen: {
      pflegestufe: 6,
      hotellerieBetreuungChfTag: 100,
      prognosejahre: 5,
      bemessungssatzModus: 'kanton',
    },
    ...extra,
  };
}

function sammleWertObjekte(knoten, pfad, treffer) {
  if (knoten === null || knoten === undefined) return treffer;
  if (Array.isArray(knoten)) {
    knoten.forEach((eintrag, index) =>
      sammleWertObjekte(eintrag, `${pfad}[${index}]`, treffer),
    );
    return treffer;
  }
  if (typeof knoten === 'object') {
    if (Object.prototype.hasOwnProperty.call(knoten, 'wert')) {
      treffer.push({ pfad, objekt: knoten });
    }
    for (const [schluessel, inhalt] of Object.entries(knoten)) {
      if (schluessel === 'wert') continue;
      sammleWertObjekte(inhalt, `${pfad}.${schluessel}`, treffer);
    }
  }
  return treffer;
}

function pruefeProvenance(ergebnis, bezeichnung) {
  const werte = sammleWertObjekte(ergebnis, bezeichnung, []);
  assert.ok(werte.length > 0, `${bezeichnung}: mindestens ein Ergebniswert erwartet`);
  for (const { pfad, objekt } of werte) {
    assert.ok(
      typeof objekt.quelle === 'string' && objekt.quelle.trim() !== '',
      `${pfad}: quelle fehlt oder ist leer`,
    );
    assert.ok(
      typeof objekt.stand === 'string' && objekt.stand.trim() !== '',
      `${pfad}: stand fehlt oder ist leer`,
    );
  }
}

// T9.1 — Provenance-Abdeckung 100 % (NFR-002/FR-017).
test('T9.1: Provenance-Abdeckung 100 % — jeder Ergebniswert aller Engines trägt nicht-leere quelle und stand', () => {
  const kantonModell = beModell();
  const bund = bundModell();
  const basis = eingabe();

  for (const weg of ['erbfall', 'schenkung', 'gemischte-schenkung']) {
    const e = { ...basis, weg };
    pruefeProvenance(berechneTransfer(e, kantonModell), `transfer.${weg}`);
  }

  const lk = berechneLaufendeKosten({
    eingabe: basis,
    kantonModell,
    bundModell: bund,
  });
  pruefeProvenance(lk, 'laufendeKosten');

  const heim = berechnePflegeheim({ eingabe: basis, bundModell: bund });
  pruefeProvenance(heim, 'pflegeheim');

  const el = berechneEL({
    eingabe: basis,
    kantonModell,
    bundModell: bund,
  });
  pruefeProvenance(el, 'el');

  const beteiligung = berechneBeteiligung({
    eingabe: basis,
    bundModell: bund,
    elVerlauf: el,
  });
  pruefeProvenance(beteiligung, 'beteiligung');

  const vergleich = berechneVergleich({
    eingabe: basis,
    kantonModell,
    bundModell: bund,
  });
  for (const weg of ['erbfall', 'schenkung', 'gemischte-schenkung']) {
    pruefeProvenance(vergleich.wege[weg].summen, `prognose.summen.${weg}`);
  }
});

function erstelleKnoten(tag) {
  return {
    tagName: tag,
    kinder: [],
    textContent: '',
    className: '',
    title: '',
    href: '',
    append(...kinder) {
      this.kinder.push(...kinder);
    },
    replaceChildren() {
      this.kinder = [];
    },
  };
}

function fakeDokument() {
  return {
    createElement(tag) {
      return erstelleKnoten(tag);
    },
  };
}

function sammleTexte(knoten, texte = []) {
  if (typeof knoten.textContent === 'string' && knoten.textContent !== '') {
    texte.push(knoten.textContent);
  }
  for (const kind of knoten.kinder ?? []) {
    sammleTexte(kind, texte);
  }
  return texte;
}

// T9.2b — dedupliziereAusweise: Ausweis einmal je Zeile bzw. Spalte, die
// Zellwerte bleiben in beiden DOM-Varianten unangetastet.
test('T9.2b: dedupliziereAusweise — Zeilen- und Spalten-Dedup, Zelltext bleibt', () => {
  const dokument = fakeDokument();
  const baueAusweis = (quelle) =>
    erstelleQuellenAusweis(
      dokument,
      { wert: 1, quelle, stand: '2026-01-01' },
      {},
    );
  const baueZelle = (text, quelle) => {
    const td = dokument.createElement('td');
    td.textContent = text;
    if (quelle) {
      const ausweis = baueAusweis(quelle);
      td.kinder.push(ausweis);
    }
    return td;
  };
  const baueZeile = (kopf, zellen) => {
    const tr = dokument.createElement('tr');
    if (kopf !== null) tr.kinder.push(kopf);
    tr.kinder.push(...zellen);
    return tr;
  };

  // Zeilen-Dedup: Zeile A gleichförmig, Zeile B je Zelle verschieden.
  const tabelle = dokument.createElement('table');
  const thead = dokument.createElement('thead');
  const kopfZeile = dokument.createElement('tr');
  for (const label of ['Kennzahl', 'Erbfall', 'Schenkung', 'Gemischte']) {
    const th = dokument.createElement('th');
    th.textContent = label;
    kopfZeile.kinder.push(th);
  }
  thead.kinder.push(kopfZeile);
  tabelle.kinder.push(thead);
  const tbody = dokument.createElement('tbody');
  const thA = dokument.createElement('th');
  thA.textContent = 'Heimkosten kumuliert';
  const thB = dokument.createElement('th');
  thB.textContent = 'Beteiligung des Kindes';
  const zeileA = baueZeile(thA, [
    baueZelle('10 CHF', 'Q1'),
    baueZelle('10 CHF', 'Q1'),
    baueZelle('10 CHF', 'Q1'),
  ]);
  const zeileB = baueZeile(thB, [
    baueZelle('1 CHF', 'Q2'),
    baueZelle('2 CHF', 'Q3'),
    baueZelle('3 CHF', 'Q4'),
  ]);
  tbody.kinder.push(zeileA, zeileB);
  tabelle.kinder.push(tbody);

  dedupliziereAusweise(dokument, tabelle);

  // Zeile A: Ausweis im Zeilenkopf, Zellen leer von Details, Text bleibt.
  assert.ok(
    thA.kinder.some((kind) => kind.tagName === 'details'),
    'Zeilen-Ausweis wandert an den Zeilenkopf',
  );
  for (const td of zeileA.kinder.slice(1)) {
    assert.equal(
      td.kinder.some((kind) => kind.tagName === 'details'),
      false,
      'deduplizierte Zelle ohne Details',
    );
    assert.ok(td.textContent.includes('CHF'), 'Zelltext bleibt erhalten');
  }
  // Zeile B: unverändert, Ausweise je Zelle.
  for (const td of zeileB.kinder.slice(1)) {
    assert.equal(
      td.kinder.filter((kind) => kind.tagName === 'details').length,
      1,
      'unterschiedliche Ausweise bleiben in der Zelle',
    );
  }
  // Spaltenköpfe unverändert (Zeilen-Dedup statt Spalten-Dedup).
  for (const th of kopfZeile.kinder) {
    assert.equal(
      th.kinder.some((kind) => kind.tagName === 'details'),
      false,
      'kein Ausweis in den Spaltenköpfen bei Zeilen-Dedup',
    );
  }

  // Spalten-Dedup ohne Zeilenköpfe (EL-Muster): Spalte B gleichförmig,
  // Ausweis landet im richtigen Spaltenkopf.
  const tabelle2 = dokument.createElement('table');
  const thead2 = dokument.createElement('thead');
  const kopfZeile2 = dokument.createElement('tr');
  for (const label of ['Jahr', 'A', 'B', 'C']) {
    const th = dokument.createElement('th');
    th.textContent = label;
    kopfZeile2.kinder.push(th);
  }
  thead2.kinder.push(kopfZeile2);
  tabelle2.kinder.push(thead2);
  const tbody2 = dokument.createElement('tbody');
  for (const jahr of [2028, 2029]) {
    tbody2.kinder.push(
      baueZeile(null, [
        baueZelle(String(jahr), null),
        baueZelle('1 CHF', 'QA'),
        baueZelle('2 CHF', 'QX'),
        baueZelle('3 CHF', 'QY'),
      ]),
    );
  }
  tabelle2.kinder.push(tbody2);

  dedupliziereAusweise(dokument, tabelle2);

  const spalteJahr = kopfZeile2.kinder[0];
  const spalteA = kopfZeile2.kinder[1];
  const spalteB = kopfZeile2.kinder[2];
  const spalteC = kopfZeile2.kinder[3];
  assert.ok(
    !spalteJahr.kinder.some((kind) => kind.tagName === 'details'),
    'kein Ausweis im Kopf der Ausweis-freien Spalte',
  );
  // Offset-Regression: jeder Ausweis muss im eigenen Spaltenkopf landen,
  // nicht verschoben in einen Nachbarkopf.
  const pruefeKopf = (spalte, quelle) => {
    const details = spalte.kinder.find((kind) => kind.tagName === 'details');
    assert.ok(details, `Spaltenkopf trägt den Ausweis ${quelle}`);
    assert.match(
      sammleTexte(details).join(' '),
      new RegExp(quelle),
      `Ausweis ${quelle} im eigenen Spaltenkopf (kein Offset-Verschub)`,
    );
  };
  pruefeKopf(spalteA, 'QA');
  pruefeKopf(spalteB, 'QX');
  pruefeKopf(spalteC, 'QY');
  for (const zeile of tbody2.kinder) {
    for (const td of zeile.kinder.slice(1)) {
      assert.ok(td.textContent.includes('CHF'), 'Zelltext bleibt erhalten');
    }
  }
});
// T9.2 — quellen.js Rendering (FR-017, C-002).
test('T9.2: quellen.js rendert Rechtsgrundlage, verwendete Parameter und Stichtag inkl. Kantonsmodell-Stichtag', () => {
  const provenance = {
    wert: 18000,
    quelle: 'Art. 6/11 HStG BE',
    stand: '2026-12-16',
    satzProzent: 1.8,
  };
  const optionen = { stichtag: '2026-01-01' };

  const text = formatiereQuellenAusweis(provenance, optionen);
  for (const erwartet of [
    'Rechtsgrundlage: Art. 6/11 HStG BE',
    'Verwendete Parameter:',
    'satzProzent: 1.8',
    'Stichtag: 2026-12-16',
    'Kantonsmodell-Stichtag: 2026-01-01',
  ]) {
    assert.ok(text.includes(erwartet), `Text-Ausweis ohne «${erwartet}»: ${text}`);
  }

  const dokument = fakeDokument();
  const ausweis = erstelleQuellenAusweis(dokument, provenance, optionen);
  assert.ok(ausweis, 'Quellen-Ausweis fehlt');
  assert.equal(ausweis.tagName, 'details');
  const ausweisText = sammleTexte(ausweis).join(' · ');
  for (const erwartet of [
    'Rechtsgrundlage',
    'Art. 6/11 HStG BE',
    'Verwendete Parameter',
    'satzProzent: 1.8',
    'Stichtag',
    '2026-12-16',
    'Kantonsmodell-Stichtag',
    '2026-01-01',
  ]) {
    assert.ok(
      ausweisText.includes(erwartet),
      `DOM-Ausweis ohne «${erwartet}»: ${ausweisText}`,
    );
  }

  const zelle = dokument.createElement('td');
  ergaenzeQuellenAusweis(dokument, zelle, provenance, {
    parameter: 'Satz 1.8 %',
    stichtag: '2026-01-01',
  });
  assert.ok(
    sammleTexte(zelle).join(' · ').includes('Satz 1.8 %'),
    'expliziter Parameter-Text wird nicht gerendert',
  );
});

// T9.3 — Terminologie-Registry 100 % (NFR-003).
test('T9.3: Terminologie-Registry — genau ein existierender Glossar-Anker pro Begriff, keine Duplikate', async () => {
  const glossar = await readFile(path.join(PUBLIC, 'glossar.html'), 'utf8');
  assert.ok(TERMINOLOGIE.length > 0, 'Terminologie-Registry ist leer');

  const begriffe = new Set();
  const anker = new Set();
  for (const eintrag of TERMINOLOGIE) {
    assert.ok(
      typeof eintrag.begriff === 'string' && eintrag.begriff.trim() !== '',
      'Registry-Eintrag ohne Begriff',
    );
    assert.ok(
      typeof eintrag.anker === 'string' && eintrag.anker.trim() !== '',
      `Registry-Eintrag «${eintrag.begriff}» ohne Anker`,
    );
    assert.ok(
      !begriffe.has(eintrag.begriff),
      `Begriff «${eintrag.begriff}» ist doppelt in der Registry`,
    );
    assert.ok(
      !anker.has(eintrag.anker),
      `Anker «${eintrag.anker}» ist doppelt in der Registry`,
    );
    begriffe.add(eintrag.begriff);
    anker.add(eintrag.anker);

    const treffer = [
      ...glossar.matchAll(new RegExp(`id="${eintrag.anker}"`, 'g')),
    ];
    assert.equal(
      treffer.length,
      1,
      `Anker id="${eintrag.anker}" für «${eintrag.begriff}» muss genau einmal in glossar.html vorkommen`,
    );
    assert.equal(
      glossarAnkerUrl(eintrag.begriff),
      `${GLOSSAR_SEITE}#${eintrag.anker}`,
    );
  }

  const dokument = fakeDokument();
  for (const eintrag of TERMINOLOGIE) {
    const link = erstelleGlossarLink(dokument, eintrag.begriff);
    assert.ok(link, `Glossar-Link für «${eintrag.begriff}» fehlt`);
    assert.equal(link.href, `${GLOSSAR_SEITE}#${eintrag.anker}`);
  }

  const begriffsLinks = erstelleBegriffsLinks(dokument, [
    'Erbfall',
    'Verkehrswert',
    'Verkehrswert',
  ]);
  assert.ok(begriffsLinks, 'Begriffs-Linkzeile fehlt');
  const links = [];
  const sammleLinks = (knoten) => {
    if (knoten.tagName === 'a') links.push(knoten);
    for (const kind of knoten.kinder ?? []) sammleLinks(kind);
  };
  sammleLinks(begriffsLinks);
  assert.equal(links.length, 2, 'doppelte Begriffe dürfen nur einmal verlinkt werden');
  assert.equal(links[0].href, `${GLOSSAR_SEITE}#erbfall`);
  assert.equal(links[1].href, `${GLOSSAR_SEITE}#verkehrswert`);
});

async function dateienUnter(verzeichnis) {
  const eintraege = await readdir(verzeichnis, { withFileTypes: true });
  const dateien = [];
  for (const eintrag of eintraege) {
    const pfad = path.join(verzeichnis, eintrag.name);
    if (eintrag.isDirectory()) {
      dateien.push(...(await dateienUnter(pfad)));
    } else {
      dateien.push(pfad);
    }
  }
  return dateien;
}

// T9.4 — Keine «Vermeiden»-Begriffe aus docs/glossary.md Spalte 3.
test('T9.4: kein Vermeiden-Begriff der ausgelieferten Glossar-Spalte 3 in UI-Texten', async () => {
  const glossarMd = await readFile(path.join(ROOT, 'docs', 'glossary.md'), 'utf8');
  const vermeiden = [];
  for (const zeile of glossarMd.split('\n')) {
    if (!zeile.startsWith('|')) continue;
    const spalten = zeile.split('|').map((spalte) => spalte.trim());
    if (spalten.length < 4) continue;
    if (spalten[1] === 'Begriff' || spalten[1].startsWith('---')) continue;
    for (const wort of spalten[3].split(',')) {
      const bereinigt = wort.trim();
      if (bereinigt !== '') vermeiden.push(bereinigt);
    }
  }
  assert.ok(vermeiden.length > 0, 'keine Vermeiden-Begriffe in docs/glossary.md gefunden');

  const dateien = (await dateienUnter(PUBLIC)).filter((datei) =>
    /\.(?:html|js)$/.test(datei),
  );
  assert.ok(dateien.length > 0, 'keine UI-Dateien unter public/ gefunden');

  for (const datei of dateien) {
    const inhalt = await readFile(datei, 'utf8');
    const klein = inhalt.toLowerCase();
    for (const wort of vermeiden) {
      assert.ok(
        !klein.includes(wort.toLowerCase()),
        `Vermeiden-Begriff «${wort}» in ${path.relative(ROOT, datei)}`,
      );
    }
  }
});

// T9.5 — Disclaimer final (FR-018/C-003).
test('T9.5: Disclaimer formuliert FR-018/C-003 und liegt im Ergebnisbereich von index.html', async () => {
  const index = await readFile(path.join(PUBLIC, 'index.html'), 'utf8');
  const ergebnis = index.match(
    /<section[^>]*id="ergebnis"[^>]*>[\s\S]*?<\/section>/,
  );
  assert.ok(ergebnis, 'Ergebnisbereich fehlt in index.html');
  const disclaimer = ergebnis[0].match(
    /<aside[^>]*class="disclaimer"[^>]*>[\s\S]*?<\/aside>/,
  );
  assert.ok(disclaimer, 'Disclaimer liegt nicht im Ergebnisbereich');
  const text = disclaimer[0]
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  assert.ok(
    text.includes(
      'ersetzt keine Rechts-, Steuer- oder Sozialberatung; unverbindliche Orientierung auf Basis vereinfachter Kantonsmodelle',
    ),
    `Disclaimer-Formulierung weicht ab: ${text}`,
  );
  assert.ok(
    text.includes('vereinfachte Kantonsmodelle'),
    `Hinweis auf vereinfachte Kantonsmodelle fehlt: ${text}`,
  );
});

// T9.6 — Glossar erreichbar (NFR-003).
test('T9.6: Ergebnisseite verlinkt das Glossar', async () => {
  const index = await readFile(path.join(PUBLIC, 'index.html'), 'utf8');
  assert.match(index, /href="glossar\.html"/);
  const ergebnis = index.match(
    /<section[^>]*id="ergebnis"[^>]*>[\s\S]*?<\/section>/,
  );
  assert.ok(ergebnis, 'Ergebnisbereich fehlt in index.html');
  assert.match(
    ergebnis[0],
    /href="glossar\.html"/,
    'Glossar-Link fehlt im Ergebnisbereich',
  );
});
