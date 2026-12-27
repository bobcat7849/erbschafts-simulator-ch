// Tests für Eingabe-Datenmodell und Formular (Ticket #2.2).
// Orakel: Akzeptanzkriterien #2.2, docs/design.md §4.1, Testdesign QA (T2.1–T2.8).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import {
  AHV_IV_PLAUSIBILITAETSGRENZE_CHF_JAHR,
  rundeChf,
  validiereEingabe,
} from '../public/src/eingabe.js';

const ROOT = path.resolve(import.meta.dirname, '..');

function fixture(anpassung = {}) {
  const basis = {
    kanton: 'BE',
    liegenschaft: {
      verkehrswertChf: 800000,
      steuerwertChf: 500000,
      hypothekChf: 200000,
    },
    weg: 'gemischte-schenkung',
    uebertragung: { jahr: 2027, gegenleistungChf: 600000 },
    heimEintritt: { jahr: 2028 },
    erbfall: { jahr: null },
    finanz: {
      ahvIvRenteChfJahr: 25000,
      pkRenteChfJahr: 20000,
      uebrigesReinvermoegenChf: 10000,
    },
    annahmen: { pflegestufe: 6, prognosejahre: 5 },
  };
  return { ...basis, ...anpassung };
}

// T2.1 — Eingabe-Objekt entspricht docs/design.md §4.1.
test('T2.1: Fixture ergibt ein gueltiges §4.1-Eingabeobjekt mit allen Schluesseln und Enums', () => {
  const ergebnis = validiereEingabe(fixture());
  assert.equal(ergebnis.gueltig, true);
  assert.deepEqual(ergebnis.meldungen, []);
  assert.deepEqual(ergebnis.eingabe, {
    kanton: 'BE',
    liegenschaft: {
      verkehrswertChf: 800000,
      steuerwertChf: 500000,
      hypothekChf: 200000,
    },
    weg: 'gemischte-schenkung',
    uebertragung: { jahr: 2027, gegenleistungChf: 600000 },
    heimEintritt: { jahr: 2028 },
    erbfall: { jahr: 2032 },
    konstellation: { beziehung: 'direktes-kind', zivilstand: 'verwitwet' },
    finanz: {
      ahvIvRenteChfJahr: 25000,
      pkRenteChfJahr: 20000,
      uebrigesReinvermoegenChf: 10000,
    },
    kind: {
      einkommenChfJahr: 0,
      vermoegenChf: 0,
      alter: 50,
      haushalt: 'alleinstehend',
      kinderImHaushalt: 0,
    },
    nutzung: { form: 'selbstbewohnt', wohnrecht: 'keins' },
    annahmen: {
      pflegestufe: 6,
      hotellerieBetreuungChfTag: 100,
      prognosejahre: 5,
      bemessungssatzModus: 'kanton',
    },
  });
  assert.equal(ergebnis.eingabe.konstellation.beziehung, 'direktes-kind');
  assert.equal(ergebnis.eingabe.konstellation.zivilstand, 'verwitwet');
  assert.equal(ergebnis.eingabe.nutzung.form, 'selbstbewohnt');
});

// T2.2 — Blockende Validierung mit deutschen Meldungen.
test('T2.2: unbrauchbare Eingaben blockieren mit deutschen Meldungen', () => {
  const faelle = [
    {
      name: 'Pflegestufe 0',
      eingabe: fixture({ annahmen: { pflegestufe: 0, prognosejahre: 5 } }),
      stichwort: /Pflegestufe/,
    },
    {
      name: 'Pflegestufe 13',
      eingabe: fixture({ annahmen: { pflegestufe: 13, prognosejahre: 5 } }),
      stichwort: /Pflegestufe/,
    },
    {
      name: 'Prognosejahre 0',
      eingabe: fixture({ annahmen: { pflegestufe: 6, prognosejahre: 0 } }),
      stichwort: /Prognosejahre/,
    },
    {
      name: 'fehlendes Uebertragungsjahr',
      eingabe: fixture({ uebertragung: { gegenleistungChf: 600000 } }),
      stichwort: /Übertragungsjahr/,
    },
    {
      name: 'negativer Verkehrswert',
      eingabe: fixture({
        liegenschaft: {
          verkehrswertChf: -1,
          steuerwertChf: 500000,
          hypothekChf: 200000,
        },
      }),
      stichwort: /Verkehrswert/,
    },
    {
      name: 'negative Gegenleistung',
      eingabe: fixture({
        uebertragung: { jahr: 2027, gegenleistungChf: -1 },
      }),
      stichwort: /Gegenleistung/,
    },
    {
      name: 'negatives Einkommen des Kindes',
      eingabe: fixture({ kind: { einkommenChfJahr: -1 } }),
      stichwort: /Einkommen des Kindes/,
    },
    {
      name: 'ungültiges Alter des Kindes',
      eingabe: fixture({ kind: { alter: 12 } }),
      stichwort: /Alter des Kindes/,
    },
  ];

  for (const fall of faelle) {
    const ergebnis = validiereEingabe(fall.eingabe);
    assert.equal(ergebnis.gueltig, false, `${fall.name} muss blockieren`);
    assert.ok(ergebnis.meldungen.length > 0, `${fall.name}: Meldung erwartet`);
    for (const meldung of ergebnis.meldungen) {
      assert.ok(meldung.text.trim().length > 0, `${fall.name}: leere Meldung`);
      assert.doesNotMatch(
        meldung.text,
        /\b(?:must|required|invalid|error)\b/i,
        `${fall.name}: Meldung nicht deutsch`,
      );
    }
    assert.ok(
      ergebnis.meldungen.some((meldung) => fall.stichwort.test(meldung.text)),
      `${fall.name}: deutsche Meldung mit ${fall.stichwort} erwartet`,
    );
  }

  // Grenzwerte Pflegestufe 1 und 12 sind zulaessig.
  for (const stufe of [1, 12]) {
    const ergebnis = validiereEingabe(
      fixture({ annahmen: { pflegestufe: stufe, prognosejahre: 5 } }),
    );
    assert.equal(ergebnis.gueltig, true, `Pflegestufe ${stufe} muss gueltig sein`);
  }
});

// T2.3 — Plausibilitaetshinweise ohne Block (E5).
test('T2.3: unplausible Werte zeigen je einen Hinweis und bleiben gueltig', () => {
  const basis = validiereEingabe(fixture());
  assert.equal(basis.gueltig, true);
  assert.deepEqual(basis.hinweise, []);

  const faelle = [
    {
      name: 'Steuerwert über Verkehrswert',
      eingabe: fixture({
        liegenschaft: {
          verkehrswertChf: 800000,
          steuerwertChf: 900000,
          hypothekChf: 200000,
        },
      }),
      feld: 'liegenschaft.steuerwertChf',
    },
    {
      name: 'AHV-Rente über Plausibilitaetsgrenze',
      eingabe: fixture({
        finanz: {
          ahvIvRenteChfJahr: 200000,
          pkRenteChfJahr: 20000,
          uebrigesReinvermoegenChf: 10000,
        },
      }),
      feld: 'finanz.ahvIvRenteChfJahr',
    },
    {
      name: 'Gegenleistung gleich Verkehrswert',
      eingabe: {
        ...fixture({
          uebertragung: { jahr: 2027, gegenleistungChf: 800000 },
        }),
        weg: undefined,
      },
      feld: 'uebertragung.gegenleistungChf',
    },
  ];

  for (const fall of faelle) {
    const ergebnis = validiereEingabe(fall.eingabe);
    assert.equal(ergebnis.gueltig, true, `${fall.name} darf nicht blockieren`);
    assert.equal(ergebnis.hinweise.length, 1, `${fall.name}: genau ein Hinweis`);
    assert.equal(ergebnis.hinweise[0].feld, fall.feld);
    assert.ok(ergebnis.hinweise[0].text.trim().length > 0);
  }

  assert.ok(AHV_IV_PLAUSIBILITAETSGRENZE_CHF_JAHR > 25000);
  assert.ok(AHV_IV_PLAUSIBILITAETSGRENZE_CHF_JAHR < 200000);
});

// T2.4 — Kein Übertragungsweg-Dropdown; gemeinsame Eingaben für alle drei Wege.
test('T2.4: kein Weg-Dropdown, Gegenleistung und Wohnrecht bleiben sichtbar und erhalten', async () => {
  const ergebnis = validiereEingabe({
    ...fixture(),
    weg: undefined,
    uebertragung: { jahr: 2027, gegenleistungChf: 600000 },
    nutzung: { form: 'selbstbewohnt', wohnrecht: 'wohnrecht' },
  });
  assert.equal(ergebnis.gueltig, true);
  assert.equal(ergebnis.eingabe.uebertragung.gegenleistungChf, 600000);
  assert.equal(ergebnis.eingabe.nutzung.wohnrecht, 'wohnrecht');

  const html = await readFile(path.join(ROOT, 'public', 'index.html'), 'utf8');
  assert.doesNotMatch(html, /<select[^>]*id="weg"|name="weg"/);
  assert.doesNotMatch(html, /id="feld-gegenleistung"[^>]*hidden/);
  assert.doesNotMatch(html, /id="feld-wohnrecht"[^>]*hidden/);
});

// T2.5 — Statisches Markup enthaelt alle FR-Felder.
test('T2.5: index.html enthaelt alle beschrifteten FR-001-007/016-Felder', async () => {
  const html = await readFile(path.join(ROOT, 'public', 'index.html'), 'utf8');
  const erwartet = [
    /Verkehrswert/,
    /Steuerwert/,
    /Hypothek/,
    /Kanton am Liegenschaftsort/,
    /value="BE"/,
    /value="ZH"/,
    /Erbfall/,
    /Schenkung/,
    /gemischte Schenkung/i,
    /Gegenleistung/,
    /Jahr der Übertragung/,
    /Erbjahr \(Todesjahr, abgeleitet\)/,
    /Jahr des Pflegeheim-Eintritts/,
    /Direktes Kind/,
    /Verwitwet/,
    /Selbstbewohnt/,
    /AHV\/IV-Rente/,
    /Pensionskassenrente/,
    /Übriges Reinvermögen/,
    /Wohnrecht bei lebzeitiger Übertragung/,
    /Mit vorbehaltenem Wohnrecht/,
    /Pflegestufe \(1–12\)/,
    /value="1"/,
    /value="12"/,
    /Hotellerie-\/Betreuungstaxe/,
    /Prognosejahre/,
    /Bemessungssatz/,
    /value="eigener-satz"/,
    /Eigener Satz/,
    /Eigener Bemessungssatz/,
    /name="bemessungssatzProzent"/,
    /Verwandtenunterstützung/,
    /Steuerbares Einkommen des Kindes/,
    /Steuerbares Vermögen des Kindes/,
    /Alter des Kindes/,
    /Haushalt des Kindes/,
    /Kinder im Haushalt des Kindes/,
  ];
  for (const muster of erwartet) {
    assert.match(html, muster, `Feldmuster ${muster} fehlt in index.html`);
  }
});

// T2.5b — FR-016: eigener Bemessungssatz 0–100 %, kanton bleibt Default.
test('T2.5b: eigener Bemessungssatz — 0–100 % plausibilisiert, kanton bleibt Default', () => {
  const standard = validiereEingabe(fixture());
  assert.equal(standard.gueltig, true);
  assert.equal(standard.eingabe.annahmen.bemessungssatzModus, 'kanton');
  assert.equal('bemessungssatzProzent' in standard.eingabe.annahmen, false);

  const mitSatz = (prozent, modus = 'eigener-satz') => {
    const basis = {
      pflegestufe: 6,
      prognosejahre: 5,
      bemessungssatzModus: modus,
    };
    const annahmen =
      prozent === undefined
        ? basis
        : { ...basis, bemessungssatzProzent: prozent };
    return validiereEingabe({ ...fixture(), annahmen });
  };

  for (const prozent of [0, 25, 100]) {
    const ergebnis = mitSatz(prozent);
    assert.equal(ergebnis.gueltig, true, `${prozent} % muss gueltig sein`);
    assert.equal(ergebnis.eingabe.annahmen.bemessungssatzModus, 'eigener-satz');
    assert.equal(ergebnis.eingabe.annahmen.bemessungssatzProzent, prozent);
  }

  for (const [name, ergebnis] of [
    ['negativ', mitSatz(-1)],
    ['ueber 100', mitSatz(101)],
    ['fehlend', mitSatz(undefined)],
    ['unbekannter Modus', mitSatz(25, 'frei')],
  ]) {
    assert.equal(ergebnis.gueltig, false, `${name} muss blockieren`);
    assert.ok(ergebnis.meldungen.length > 0, `${name}: Meldung erwartet`);
  }
  assert.ok(
    mitSatz(-1).meldungen.some(
      (meldung) => meldung.feld === 'annahmen.bemessungssatzProzent',
    ),
  );
  assert.ok(
    mitSatz(25, 'frei').meldungen.some(
      (meldung) => meldung.feld === 'annahmen.bemessungssatzModus',
    ),
  );
});

// T2.6 — Default Prognosejahre (E4).
test('T2.6: Prognosejahre haben ohne Eingabe den Default 10', () => {
  const ergebnis = validiereEingabe({});
  assert.equal(ergebnis.eingabe.annahmen.prognosejahre, 10);
});

// T2.7 — Rundungs-Helfer (C-004, kaufmaennische Rundung auf ganze Franken).
test('T2.7: rundeChf rundet kaufmaennisch auf ganze Franken', () => {
  assert.equal(rundeChf(123.45), 123);
  assert.equal(rundeChf(123.5), 124);
  assert.equal(rundeChf(124.5), 125);
  assert.equal(rundeChf(-123.5), -124);
  assert.equal(rundeChf(0), 0);
});

// T2.8 — Node-Importierbarkeit ohne DOM.
test('T2.8: eingabe.js laesst sich in Node ohne DOM importieren', async () => {
  const url = pathToFileURL(path.join(ROOT, 'public', 'src', 'eingabe.js')).href;
  const modul = await import(url);
  assert.equal(typeof modul.validiereEingabe, 'function');
  assert.equal(typeof modul.rundeChf, 'function');
});

// T2.9 — E11: Erbjahr wird abgeleitet (Heimeintritt + Prognosejahre − 1).
test('T2.9: Erbjahr abgeleitet — 2037 + 10 − 1 = 2046, mitgegebenes Jahr überschrieben, ohne Heimeintritt null, kein Block', () => {
  const standard = validiereEingabe(
    fixture({
      heimEintritt: { jahr: 2037 },
      annahmen: { pflegestufe: 6, prognosejahre: 10 },
    }),
  );
  assert.equal(standard.eingabe.erbfall.jahr, 2046);

  // Default prognosejahre 10.
  const ohnePrognose = validiereEingabe({
    ...fixture(),
    heimEintritt: { jahr: 2037 },
    annahmen: { pflegestufe: 6 },
    erbfall: { jahr: 1999 },
  });
  assert.equal(ohnePrognose.eingabe.annahmen.prognosejahre, 10);
  assert.equal(ohnePrognose.eingabe.erbfall.jahr, 2046);

  // Mitgegebenes erbfall.jahr wird überschrieben.
  const ueberschrieben = validiereEingabe(
    fixture({ erbfall: { jahr: 1999 } }),
  );
  assert.equal(ueberschrieben.gueltig, true);
  assert.equal(ueberschrieben.eingabe.erbfall.jahr, 2032);

  // Ohne Heimeintritt bleibt erbfall.jahr null.
  const ohneHeim = validiereEingabe(fixture({ heimEintritt: {} }));
  assert.equal(ohneHeim.eingabe.erbfall.jahr, null);
  assert.equal(ohneHeim.gueltig, false);
  assert.ok(
    ohneHeim.meldungen.some((meldung) => meldung.feld === 'heimEintritt.jahr'),
  );

  // Keine erbfall-Validierung mehr.
  const keinBlock = validiereEingabe(fixture({ erbfall: { jahr: 1899 } }));
  assert.equal(
    keinBlock.meldungen.some((meldung) => meldung.feld === 'erbfall.jahr'),
    false,
  );
});
