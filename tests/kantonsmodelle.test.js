// Kantonsmodelle BE/ZH und Bundesparameter (Ticket #2.3, Testdesign Stage 3 T3.1–T3.8).
// Orakel: Akzeptanzkriterien #3 und docs/design.md §4.2/§4.3/§8.
// Das Gate prüft das Verdikt des Validators über die ausgelieferten Dateien, nicht Werte.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { validiereKantonsmodell, erzeugeLoader } from '../public/src/kantone.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const DATA = path.join(ROOT, 'public', 'data');
const KANTONE = path.join(DATA, 'kantone');
const FIXTURES = path.join(ROOT, 'tests', 'fixtures', 'data');
const FIXTURE_BASIS = pathToFileURL(FIXTURES + path.sep).href;

async function liesJson(pfad) {
  return JSON.parse(await readFile(pfad, 'utf8'));
}

function fixtureFetch(zaehler = null) {
  return async (url) => {
    if (zaehler) zaehler.aufrufe += 1;
    const pfad = fileURLToPath(url);
    const inhalt = await readFile(pfad, 'utf8');
    return {
      ok: true,
      status: 200,
      json: async () => JSON.parse(inhalt),
    };
  };
}

// T3.1 — Gate grün über Auslieferung (Struktur-Verdikt, keine Wert-Assertions).
test('T3.1: Validator-Verdikt über index.json, be.json, zh.json und bund.json ist gültig', async () => {
  const dateien = [
    path.join(KANTONE, 'index.json'),
    path.join(KANTONE, 'be.json'),
    path.join(KANTONE, 'zh.json'),
    path.join(DATA, 'bund.json'),
  ];
  for (const datei of dateien) {
    const dokument = await liesJson(datei);
    const verdikt = validiereKantonsmodell(dokument);
    assert.equal(
      verdikt.gueltig,
      true,
      `${path.relative(ROOT, datei)}: ${verdikt.fehler.join('; ')}`,
    );
    assert.deepEqual(verdikt.fehler, [], `${path.relative(ROOT, datei)}: Fehlerliste leer`);
  }
});

// T3.2 — Validator-Negative mit Fixture Struktur (nicht aus public/).
test('T3.2: Validator lehnt fehlende Metadaten, falsche Array-Länge und unbekannte Enums ab', async () => {
  const basis = await liesJson(path.join(FIXTURES, 'kantone', 'tst.json'));

  const ohneStand = structuredClone(basis);
  delete ohneStand.parameter.erbSchenkungsSteuer.stand;

  const ohneQuelle = structuredClone(basis);
  delete ohneQuelle.parameter.handaenderungssteuer.quelle;

  const elfWerte = structuredClone(basis);
  elfWerte.parameter.elTagestaxeHoechstbetrag.werte =
    elfWerte.parameter.elTagestaxeHoechstbetrag.werte.slice(0, 11);

  const unbekanntesEnum = structuredClone(basis);
  unbekanntesEnum.parameter.gemischteSchenkung.bemessung = 'unbekannt';

  const faelle = [
    { name: 'ohne stand', modell: ohneStand, erwartung: /stand/ },
    { name: 'ohne quelle', modell: ohneQuelle, erwartung: /quelle/ },
    { name: '11 statt 12 Werte', modell: elfWerte, erwartung: /12 Werte/ },
    {
      name: 'unbekannter bemessung-Enum',
      modell: unbekanntesEnum,
      erwartung: /bemessung/,
    },
  ];

  for (const { name, modell, erwartung } of faelle) {
    const verdikt = validiereKantonsmodell(modell);
    assert.equal(verdikt.gueltig, false, `${name}: muss abgelehnt werden`);
    assert.ok(verdikt.fehler.length > 0, `${name}: konkrete Fehlermeldung erwartet`);
    assert.ok(
      verdikt.fehler.some((meldung) => erwartung.test(meldung)),
      `${name}: Fehlermeldung passt nicht (${verdikt.fehler.join('; ')})`,
    );
  }
});

// T3.3 — Offene Parameter: Null nur mit offen-Flag, nicht-offene Null-Werte abgelehnt.
test('T3.3: offene Null-Werte sind gültig, Null auf nicht-offenem Parameter wird abgelehnt', async () => {
  const beStruktur = await liesJson(path.join(FIXTURES, 'kantone', 'tst.json'));
  assert.equal(beStruktur.parameter.liegenschaftssteuer.annahmePromille, null);
  assert.equal(beStruktur.parameter.vermoegenssteuerGrenzsatz.promille, null);
  const offenVerdikt = validiereKantonsmodell(beStruktur);
  assert.equal(offenVerdikt.gueltig, true, offenVerdikt.fehler.join('; '));

  const bund = await liesJson(path.join(FIXTURES, 'bund.json'));
  const geschlossenNull = structuredClone(bund);
  geschlossenNull.parameter.eigenanteilMaxChfTag.chfTag = null;
  const geschlossenVerdikt = validiereKantonsmodell(geschlossenNull);
  assert.equal(geschlossenVerdikt.gueltig, false);
  assert.ok(
    geschlossenVerdikt.fehler.some((meldung) => /eigenanteilMaxChfTag/.test(meldung)),
    `konkrete Fehlermeldung zu eigenanteilMaxChfTag erwartet: ${geschlossenVerdikt.fehler.join('; ')}`,
  );
});

// T3.4 — NFR-005: fiktiver Kanton «TST» als Datei in tests/fixtures/ ohne Codeänderung.
test('T3.4: fiktiver Kanton TST besteht Validator, Manifest und Loader ohne Codeänderung', async () => {
  const tst = await liesJson(path.join(FIXTURES, 'kantone', 'tst.json'));
  const manifest = await liesJson(path.join(FIXTURES, 'kantone', 'index.json'));

  const tstVerdikt = validiereKantonsmodell(tst);
  assert.equal(tstVerdikt.gueltig, true, tstVerdikt.fehler.join('; '));
  assert.deepEqual(tstVerdikt.fehler, []);

  const manifestVerdikt = validiereKantonsmodell(manifest);
  assert.equal(manifestVerdikt.gueltig, true, manifestVerdikt.fehler.join('; '));
  assert.deepEqual(manifestVerdikt.fehler, []);
  assert.ok(
    manifest.kantone.some((eintrag) => eintrag.kanton === 'TST'),
    'test-lokales Manifest muss TST enthalten',
  );

  const lader = erzeugeLoader({ basisUrl: FIXTURE_BASIS, fetchFn: fixtureFetch() });
  const geladen = await lader.ladeAlle();
  assert.equal(geladen.kantonModelle.TST.kanton, 'TST');
});

// T3.5 — Manifest kohärent: jeder gelistete Kantonsdatei-Pfad existiert im Checkout.
test('T3.5: jeder im Manifest gelistete Kantonsdatei-Pfad existiert', async () => {
  const manifest = await liesJson(path.join(KANTONE, 'index.json'));
  assert.ok(manifest.kantone.length > 0, 'Manifest listet mindestens einen Kanton');
  for (const eintrag of manifest.kantone) {
    const ziel = path.resolve(KANTONE, eintrag.datei);
    assert.ok(existsSync(ziel), `Manifest-Pfad ${eintrag.datei} fehlt`);
  }
});

// T3.6 — Loader cached: zweiter Aufruf löst keinen weiteren fetch aus.
test('T3.6: Loader cached die Datei nach erstem Laden (Fetch-Zähler bleibt 1)', async () => {
  const zaehler = { aufrufe: 0 };
  const lader = erzeugeLoader({
    basisUrl: FIXTURE_BASIS,
    fetchFn: fixtureFetch(zaehler),
  });
  const erstes = await lader.ladeKantonDatei('tst.json');
  assert.equal(zaehler.aufrufe, 1);
  const zweites = await lader.ladeKantonDatei('tst.json');
  assert.equal(zaehler.aufrufe, 1);
  assert.deepEqual(zweites, erstes);
});

// T3.7 — Modell-Anzeige-Daten: Loader-Ausgabe liefert modellVersion und stichtag je Kanton.
test('T3.7: Loader-Ausgabe je Kanton zeigt modellVersion und stichtag', async () => {
  const lader = erzeugeLoader({ basisUrl: FIXTURE_BASIS, fetchFn: fixtureFetch() });
  const { kantonModelle } = await lader.ladeAlle();
  const modelle = Object.values(kantonModelle);
  assert.ok(modelle.length > 0, 'mindestens ein Kantonsmodell geladen');
  for (const modell of modelle) {
    assert.equal(typeof modell.modellVersion, 'string');
    assert.ok(modell.modellVersion.length > 0, 'modellVersion ist lesbar');
    assert.equal(typeof modell.stichtag, 'string');
    assert.ok(modell.stichtag.length > 0, 'stichtag ist lesbar');
  }
});

// T3.8 — Rechtstand-Pin Stichtag (C-002): initialer Stichtag bleibt sichtbar.
test('T3.8: alle ausgelieferten Modelle tragen den Stichtag 2026-01-01', async () => {
  const pfade = [
    path.join(KANTONE, 'be.json'),
    path.join(KANTONE, 'zh.json'),
    path.join(DATA, 'bund.json'),
  ];
  for (const pfad of pfade) {
    const modell = await liesJson(pfad);
    assert.equal(
      modell.stichtag,
      '2026-01-01',
      `${path.relative(ROOT, pfad)}: Stichtag 2026-01-01`,
    );
  }
});
