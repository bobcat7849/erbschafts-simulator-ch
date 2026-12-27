// Pflegeheim-Engine: Tageskosten-Aufschlüsselung je Pflegestufe — Ticket #2.6,
// Testdesign Stage 3 T6.1–T6.3 und Provenance-Scan (T6.10). Fixture-Modelle
// stehen in dieser Testdatei (Design §8), nicht in public/data/.

import test from 'node:test';
import assert from 'node:assert/strict';

import { berechnePflegeheim } from '../public/src/engines/pflegeheim.js';

const OKP = [9.6, 19.2, 28.8, 38.4, 48, 57.6, 67.2, 76.8, 86.4, 96, 105.6, 115.2];

function bundFixture() {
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
        offen: false,
        quelle: 'Testquelle Pflegekosten-Faktor (Modellannahme)',
        stand: '2026-12-16',
      },
    },
  };
}

function eingabe({ pflegestufe = 12, hotellerie = 50 } = {}) {
  return {
    annahmen: {
      pflegestufe,
      hotellerieBetreuungChfTag: hotellerie,
      prognosejahre: 5,
      bemessungssatzModus: 'kanton',
    },
  };
}

function nah(wert, erwartet, tolerance = 1e-9) {
  assert.ok(
    Math.abs(wert - erwartet) < tolerance,
    `erwartet ${erwartet}, erhalten ${wert}`,
  );
}

function sammleWertObjekte(knoten, pfad = 'ergebnis', treffer = []) {
  if (Array.isArray(knoten)) {
    knoten.forEach((eintrag, index) =>
      sammleWertObjekte(eintrag, `${pfad}[${index}]`, treffer),
    );
    return treffer;
  }
  if (knoten && typeof knoten === 'object') {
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

// T6.1 — Stufe 12: Deckel 23.00 greift, Restfinanzierung 92.20.
test('T6.1: Stufe 12 — OKP 115.20, Eigenanteil 23.00 (Deckel), Rest 92.20, Hotellerie 50 zulasten Bewohner', () => {
  const ergebnis = berechnePflegeheim({
    eingabe: eingabe({ pflegestufe: 12, hotellerie: 50 }),
    bundModell: bundFixture(),
  });

  assert.equal(ergebnis.pflegestufe, 12);
  assert.equal(ergebnis.okpBeitrag.wert, 115.2);
  assert.equal(ergebnis.anerkanntePflegekosten.wert, 230.4);
  assert.equal(ergebnis.anerkanntePflegekosten.annahme, true);
  assert.equal(ergebnis.eigenanteil.wert, 23);
  assert.equal(ergebnis.eigenanteil.gedeckelt, true);
  nah(ergebnis.eigenanteil.ungedeckelt, 23.04);
  nah(ergebnis.restfinanzierung.wert, 92.2);
  // Aufschlüsselung ergibt restlos die anerkannten Pflegekosten.
  nah(
    ergebnis.okpBeitrag.wert +
      ergebnis.eigenanteil.wert +
      ergebnis.restfinanzierung.wert,
    ergebnis.anerkanntePflegekosten.wert,
  );
  assert.equal(ergebnis.hotellerieBetreuung.wert, 50);
  assert.equal(ergebnis.hotellerieBetreuung.zulastenBewohner, true);
  // Total pro Jahr zulasten des Bewohners: (23.00 + 50) × 365.
  nah(ergebnis.totalJahr.wert, 26645);
  assert.ok(ergebnis.totalJahr.quelle.length > 0);
});

// T6.2 — Stufe 10: unter dem Deckel.
test('T6.2: Stufe 10 — Eigenanteil 19.20 (nicht 23.00), Rest 76.80', () => {
  const ergebnis = berechnePflegeheim({
    eingabe: eingabe({ pflegestufe: 10 }),
    bundModell: bundFixture(),
  });

  assert.equal(ergebnis.okpBeitrag.wert, 96);
  assert.equal(ergebnis.anerkanntePflegekosten.wert, 192);
  nah(ergebnis.eigenanteil.wert, 19.2);
  assert.equal(ergebnis.eigenanteil.gedeckelt, false);
  nah(ergebnis.restfinanzierung.wert, 76.8);
});

// T6.3 — Plateau-Mapping über alle 12 Stufen.
test('T6.3: alle 12 Stufen liefern das OKP-Plateau (Stufe 1 = 9.60, Stufe 12 = 115.20)', () => {
  for (let stufe = 1; stufe <= 12; stufe += 1) {
    const ergebnis = berechnePflegeheim({
      eingabe: eingabe({ pflegestufe: stufe }),
      bundModell: bundFixture(),
    });
    assert.equal(
      ergebnis.okpBeitrag.wert,
      OKP[stufe - 1],
      `Stufe ${stufe}`,
    );
  }
  const stufe1 = berechnePflegeheim({
    eingabe: eingabe({ pflegestufe: 1 }),
    bundModell: bundFixture(),
  });
  const stufe12 = berechnePflegeheim({
    eingabe: eingabe({ pflegestufe: 12 }),
    bundModell: bundFixture(),
  });
  assert.equal(stufe1.okpBeitrag.wert, 9.6);
  assert.equal(stufe12.okpBeitrag.wert, 115.2);
});

// T6.10 (Teil) — jeder Ergebniswert trägt nicht-leere quelle und stand.
test('T6.10 (Pflegeheim): jeder Ergebniswert trägt quelle und stand', () => {
  const ergebnis = berechnePflegeheim({
    eingabe: eingabe({ pflegestufe: 12 }),
    bundModell: bundFixture(),
  });
  const werte = sammleWertObjekte(ergebnis);
  assert.ok(werte.length > 0, 'mindestens ein Ergebniswert erwartet');
  for (const { pfad, objekt } of werte) {
    assert.ok(
      typeof objekt.quelle === 'string' && objekt.quelle.trim().length > 0,
      `${pfad}: quelle fehlt oder ist leer`,
    );
    assert.ok(
      typeof objekt.stand === 'string' && objekt.stand.trim().length > 0,
      `${pfad}: stand fehlt oder ist leer`,
    );
  }
});
