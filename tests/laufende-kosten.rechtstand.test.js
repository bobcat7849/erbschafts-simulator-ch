// Rechtstand-Pins der Laufende-Kosten-Engine (NFR-006, Ticket #2.5, Testdesign
// T5.8). Läuft gegen die ausgelieferten Modelle be.json, zh.json und bund.json.
// Handrechnung mit Fixture-Eingaben (Verkehrswert 800 000, Steuerwert 500 000,
// Hypothek 200 000): BE LiegSt 1.0 ‰ × 800 000 = 800; BE VSt 3.0 ‰ × 300 000
// = 900; EM 3.0 % × 800 000 × 20 % = 4 800 (2028), ab 2029 = 0; Pauschale 6 000.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { berechneLaufendeKosten } from '../public/src/engines/laufende-kosten.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const DATA = path.join(ROOT, 'public', 'data');
const KANTONE = path.join(DATA, 'kantone');

async function ladeModell(datei) {
  return JSON.parse(await readFile(path.join(KANTONE, datei), 'utf8'));
}

async function ladeBund() {
  return JSON.parse(await readFile(path.join(DATA, 'bund.json'), 'utf8'));
}

function eingabe(kanton) {
  return {
    kanton,
    liegenschaft: {
      verkehrswertChf: 800000,
      steuerwertChf: 500000,
      hypothekChf: 200000,
    },
    weg: 'schenkung',
    uebertragung: { jahr: 2027, gegenleistungChf: 0 },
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

test('T5.8: Rechtstand-Pins ZH-LiegSt 0, BE-Annahme ≤ 1.5 ‰, Eigenmietwert-Ende 2029-01-01', async () => {
  const zh = await ladeModell('zh.json');
  const be = await ladeModell('be.json');
  const bund = await ladeBund();

  // ZH Liegenschaftssteuer = keine, mit Quelle und Stand.
  assert.equal(zh.parameter.liegenschaftssteuer.status, 'keine');
  assert.ok(zh.parameter.liegenschaftssteuer.quelle.trim().length > 0);
  assert.ok(zh.parameter.liegenschaftssteuer.stand.trim().length > 0);

  // BE Liegenschaftssteuer: dokumentierte Annahme > 0 und ≤ 1.5 ‰.
  const beLiegSt = be.parameter.liegenschaftssteuer;
  assert.equal(beLiegSt.annahme, true);
  assert.ok(beLiegSt.annahmePromille > 0);
  assert.ok(beLiegSt.annahmePromille <= 1.5);
  assert.ok(beLiegSt.maxPromille <= 1.5);
  assert.ok(beLiegSt.quelle.trim().length > 0);
  assert.ok(beLiegSt.stand.trim().length > 0);

  // Eigenmietwert-Ende ist Rechtstand-Konstante 2029-01-01.
  assert.equal(bund.parameter.eigenmietwertEnde.datum, '2029-01-01');
  assert.ok(bund.parameter.eigenmietwertEnde.quelle.trim().length > 0);
  assert.ok(bund.parameter.eigenmietwertEnde.stand.trim().length > 0);

  // Handrechnung gegen die ausgelieferten Modelle.
  const bundErgebnis = berechneLaufendeKosten({
    eingabe: eingabe('BE'),
    kantonModell: be,
    bundModell: bund,
  });
  const be2028 = bundErgebnis.reihe.find((zeile) => zeile.jahr === 2028);
  const be2029 = bundErgebnis.reihe.find((zeile) => zeile.jahr === 2029);
  assert.equal(be2028.liegenschaftssteuer.wert, 800);
  assert.equal(
    be2028.liegenschaftssteuer.quelle,
    be.parameter.liegenschaftssteuer.quelle,
  );
  assert.equal(be2028.vermoegenssteuerEffekt.wert, 900);
  assert.equal(be2028.eigenmietwertEffekt.wert, 4800);
  assert.equal(be2029.eigenmietwertEffekt.wert, 0);
  assert.ok(be2029.kennzeichnung);

  const zhErgebnis = berechneLaufendeKosten({
    eingabe: eingabe('ZH'),
    kantonModell: zh,
    bundModell: bund,
  });
  for (const zeile of zhErgebnis.reihe) {
    assert.equal(zeile.liegenschaftssteuer.wert, 0);
    assert.equal(
      zeile.liegenschaftssteuer.quelle,
      zh.parameter.liegenschaftssteuer.quelle,
    );
  }
  const zh2028 = zhErgebnis.reihe.find((zeile) => zeile.jahr === 2028);
  assert.equal(zh2028.vermoegenssteuerEffekt.wert, 600);
});
