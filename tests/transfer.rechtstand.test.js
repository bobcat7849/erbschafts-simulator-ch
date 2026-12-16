// Rechtstand-Pins der Transfers-Engine (NFR-006, Ticket #2.4, Testdesign T4.11).
// Läuft gegen die ausgelieferten Kantonsmodelle be.json und zh.json. Die
// Erwartungswerte sind aus deren aktuellen Parametern von Hand nachgerechnet:
// BE HandÄSt = 1.8 % der Gegenleistung (Art. 6/11 HStG BE, be.json), ZH-Gebühren
// = je 1 ‰ des Verkehrswerts, min. CHF 100 (zh.json), ZH-Vermutung 25 %.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { berechneTransfer } from '../public/src/engines/transfer.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const KANTONE = path.join(ROOT, 'public', 'data', 'kantone');

async function ladeModell(datei) {
  return JSON.parse(await readFile(path.join(KANTONE, datei), 'utf8'));
}

function eingabe({
  kanton,
  weg,
  verkehrswertChf = 800000,
  steuerwertChf = 800000,
  gegenleistungChf = 0,
}) {
  return {
    kanton,
    liegenschaft: { verkehrswertChf, steuerwertChf, hypothekChf: 0 },
    weg,
    uebertragung: { jahr: 2027, gegenleistungChf },
    heimEintritt: { jahr: 2028, monatOptional: null },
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
  };
}

test('T4.11 BE-1: Erbfall — Steuer 0 (befreit), HandÄSt 0, GGSt vollstaendig aufgeschoben', async () => {
  const be = await ladeModell('be.json');
  const ergebnis = berechneTransfer(eingabe({ kanton: 'BE', weg: 'erbfall' }), be);

  assert.equal(ergebnis.erbSchenkungsSteuer.wert, 0);
  assert.equal(ergebnis.erbSchenkungsSteuer.befreit, true);
  assert.equal(
    ergebnis.erbSchenkungsSteuer.quelle,
    be.parameter.erbSchenkungsSteuer.quelle,
  );
  assert.equal(
    ergebnis.erbSchenkungsSteuer.stand,
    be.parameter.erbSchenkungsSteuer.stand,
  );
  assert.equal(ergebnis.handaenderungssteuer.wert, 0);
  assert.equal(
    ergebnis.handaenderungssteuer.quelle,
    be.parameter.handaenderungssteuer.quelle,
  );
  assert.equal(ergebnis.grundstueckgewinnsteuer.aufschub.wert, 'vollstaendig');
  assert.ok(ergebnis.grundstueckgewinnsteuer.latenteSteuerHinweis.length > 0);
});

test('T4.11 BE-2: Schenkung — Steuer 0 (befreit), HandÄSt 0 (Nachkommen befreit)', async () => {
  const be = await ladeModell('be.json');
  const ergebnis = berechneTransfer(eingabe({ kanton: 'BE', weg: 'schenkung' }), be);

  assert.equal(ergebnis.erbSchenkungsSteuer.wert, 0);
  assert.equal(ergebnis.erbSchenkungsSteuer.befreit, true);
  assert.equal(ergebnis.handaenderungssteuer.wert, 0);
  assert.equal(ergebnis.handaenderungssteuer.befreit, true);
});

test('T4.11 BE-3: gemischte Schenkung 600 000 — Zuwendung 200 000, Steuer 0, HandÄSt 0', async () => {
  const be = await ladeModell('be.json');
  const ergebnis = berechneTransfer(
    eingabe({ kanton: 'BE', weg: 'gemischte-schenkung', gegenleistungChf: 600000 }),
    be,
  );

  // Handrechnung: 800 000 − 600 000 = 200 000.
  assert.equal(ergebnis.gemischteSchenkung.bejaht.wert, true);
  assert.equal(ergebnis.gemischteSchenkung.differenz.wert, 200000);
  assert.equal(ergebnis.steuerbareZuwendung.wert, 200000);
  assert.equal(ergebnis.erbSchenkungsSteuer.wert, 0);
  assert.equal(ergebnis.handaenderungssteuer.wert, 0);
});

test('T4.11 BE-4: entgeltlich 850 000 — Differenz 0, HandÄSt 1.8 % der Gegenleistung = 15 300', async () => {
  const be = await ladeModell('be.json');
  const ergebnis = berechneTransfer(
    eingabe({ kanton: 'BE', weg: 'gemischte-schenkung', gegenleistungChf: 850000 }),
    be,
  );

  // Handrechnung: 850 000 × 1,8 % = 15 300 (Art. 6/11 HStG BE; be.json `bemessung: gegenleistung`).
  assert.equal(ergebnis.gemischteSchenkung.bejaht.wert, false);
  assert.equal(ergebnis.gemischteSchenkung.differenz.wert, 0);
  assert.equal(ergebnis.steuerbareZuwendung.wert, 0);
  assert.equal(ergebnis.handaenderungssteuer.wert, 15300);
  assert.equal(ergebnis.handaenderungssteuer.quelle, be.parameter.handaenderungssteuer.quelle);
  assert.match(ergebnis.grundstueckgewinnsteuer.hinweis, /vollen Verkauf/);
});

test('T4.11 ZH-1: Erbfall — Steuer 0, HandÄSt 0, keine Gebühren, GGSt vollstaendig', async () => {
  const zh = await ladeModell('zh.json');
  const ergebnis = berechneTransfer(eingabe({ kanton: 'ZH', weg: 'erbfall' }), zh);

  assert.equal(ergebnis.erbSchenkungsSteuer.wert, 0);
  assert.equal(ergebnis.erbSchenkungsSteuer.befreit, true);
  assert.equal(
    ergebnis.erbSchenkungsSteuer.quelle,
    zh.parameter.erbSchenkungsSteuer.quelle,
  );
  assert.equal(ergebnis.handaenderungssteuer.wert, 0);
  assert.equal(ergebnis.notariatsgebuehr.wert, 0);
  assert.equal(ergebnis.grundbuchgebuehr.wert, 0);
  assert.equal(ergebnis.grundstueckgewinnsteuer.aufschub.wert, 'vollstaendig');
});

test('T4.11 ZH-2: Schenkung — Steuer 0, HandÄSt 0, Gebühren je 800 (1 ‰ von 800 000)', async () => {
  const zh = await ladeModell('zh.json');
  const ergebnis = berechneTransfer(eingabe({ kanton: 'ZH', weg: 'schenkung' }), zh);

  assert.equal(ergebnis.erbSchenkungsSteuer.wert, 0);
  assert.equal(ergebnis.handaenderungssteuer.wert, 0);
  // Handrechnung: 800 000 × 1 ‰ = 800 je Gebühr.
  assert.equal(ergebnis.notariatsgebuehr.wert, 800);
  assert.equal(ergebnis.grundbuchgebuehr.wert, 800);
  assert.equal(
    ergebnis.notariatsgebuehr.quelle,
    zh.parameter.handaenderungssteuer.quelle,
  );
});

test('T4.11 ZH-3: gemischte Schenkung 580 000 — 27.5 % ≥ 25 %: Zuwendung 220 000, Steuer 0', async () => {
  const zh = await ladeModell('zh.json');
  const ergebnis = berechneTransfer(
    eingabe({ kanton: 'ZH', weg: 'gemischte-schenkung', gegenleistungChf: 580000 }),
    zh,
  );

  // Handrechnung: Differenz 220 000 = 27,5 % von 800 000; Grenze 25 %.
  assert.equal(ergebnis.gemischteSchenkung.differenz.wert, 220000);
  assert.equal(ergebnis.gemischteSchenkung.differenzProzent.wert, 27.5);
  assert.equal(ergebnis.gemischteSchenkung.vermutungGreift.wert, true);
  assert.equal(ergebnis.steuerbareZuwendung.wert, 220000);
  assert.equal(ergebnis.erbSchenkungsSteuer.wert, 0);
  assert.match(ergebnis.gemischteSchenkung.ausweis, /25\s*%/);
});

test('T4.11 ZH-4: gemischte Schenkung 620 000 — 22.5 % < 25 %: entgeltlicher Kauf, Zuwendung 0', async () => {
  const zh = await ladeModell('zh.json');
  const ergebnis = berechneTransfer(
    eingabe({ kanton: 'ZH', weg: 'gemischte-schenkung', gegenleistungChf: 620000 }),
    zh,
  );

  // Handrechnung: Differenz 180 000 = 22,5 % von 800 000 < 25 %.
  assert.equal(ergebnis.gemischteSchenkung.differenz.wert, 180000);
  assert.equal(ergebnis.gemischteSchenkung.differenzProzent.wert, 22.5);
  assert.equal(ergebnis.gemischteSchenkung.vermutungGreift.wert, false);
  assert.equal(ergebnis.steuerbareZuwendung.wert, 0);
  assert.match(ergebnis.gemischteSchenkung.hinweis, /entgeltlicher Kauf/);
});

test('T4.11 ZH-5: Gebühren-Mindestdeckel bei Basis 60 000 — je 100 statt 60', async () => {
  const zh = await ladeModell('zh.json');
  const ergebnis = berechneTransfer(
    eingabe({
      kanton: 'ZH',
      weg: 'schenkung',
      verkehrswertChf: 60000,
      steuerwertChf: 60000,
    }),
    zh,
  );

  // Handrechnung: 60 000 × 1 ‰ = 60 < 100 → Mindestbetrag 100 je Gebühr.
  assert.equal(ergebnis.notariatsgebuehr.wert, 100);
  assert.equal(ergebnis.grundbuchgebuehr.wert, 100);
});
