// EL-Engine: Anspruch je Jahr, Eigentümerstand des Hauses (FR-004),
// selbstbewohnte Liegenschaft nach E9 (Art. 9a Abs. 2 + Art. 11 Abs. 1 lit. c
// ELG, SR 831.30), Vermögensschwelle, Vermögensverzehr, Tagestaxe-Deckel,
// 6-Monats-Regel und Rechtstand-Pins — Ticket #2.6, Testdesign Stage 3
// T6.4–T6.11 (korrigierte Fassungen 7787113578 und 7798459966).
// Fixture-Modelle stehen in dieser Testdatei (Design §8), nicht in public/data/.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { berechneEL, berechneELJahr } from '../public/src/engines/el.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const DATA = path.join(ROOT, 'public', 'data');
const KANTONE = path.join(DATA, 'kantone');

const BE_TAGESTAXE = [
  180.55, 182.7, 196.6, 203.55, 203.55, 203.55, 203.55, 203.55, 203.55,
  203.55, 203.55, 203.55,
];

function zhFixture() {
  return {
    kanton: 'ZH',
    name: 'Zürich',
    modellVersion: '2026-12-16',
    stichtag: '2026-01-01',
    parameter: {
      elTagestaxeHoechstbetrag: {
        art: 'fix',
        wert: 268,
        quelle: 'Testquelle EL-Tagestaxe ZH',
        stand: '2025',
      },
      persoenlicheAuslagen: {
        chfMonat: 320,
        annahme: true,
        offen: false,
        quelle: 'Testquelle persönliche Auslagen ZH (Modellannahme)',
        stand: '2026-12-16',
      },
      vermoegensverzehrImHeim: {
        faktor: '1/5',
        annahme: true,
        offen: false,
        quelle: 'Testquelle Vermögensverzehr ZH (Modellannahme)',
        stand: '2026-12-16',
      },
    },
  };
}

function beFixture() {
  return {
    kanton: 'BE',
    name: 'Bern',
    modellVersion: '2026-12-16',
    stichtag: '2026-01-01',
    parameter: {
      elTagestaxeHoechstbetrag: {
        art: 'je-pflegestufe',
        werte: [...BE_TAGESTAXE],
        quelle: 'Testquelle EL-Tagestaxe BE',
        stand: '2025',
      },
      persoenlicheAuslagen: {
        chfMonat: 320,
        annahme: true,
        offen: false,
        quelle: 'Testquelle persönliche Auslagen BE (Modellannahme)',
        stand: '2026-12-16',
      },
      vermoegensverzehrImHeim: {
        faktor: '1/5',
        annahme: true,
        offen: false,
        quelle: 'Testquelle Vermögensverzehr BE (Modellannahme)',
        stand: '2026-12-16',
      },
    },
  };
}

function bundFixture() {
  return {
    bereich: 'bund',
    modellVersion: '2026-12-16',
    stichtag: '2026-01-01',
    parameter: {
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
        quelle:
          'Art. 11 Abs. 1 lit. c ELG (SR 831.30) Testquelle 112 500 Liegenschafts-Freibetrag',
        stand: '2026-01-01',
      },
      elHeimeintrittBewohnung: {
        regel: 'Ab dem Eintrittsjahr gilt die Liegenschaft als nicht mehr bewohnt',
        annahme: true,
        offen: false,
        quelle:
          'Art. 9a Abs. 2 und Art. 11 Abs. 1 lit. c ELG (SR 831.30) Testquelle Bewohnung',
        stand: '2026-01-01',
      },
      kvgPraemieDefault: {
        chfJahr: 5000,
        chfMonat: 5000 / 12,
        annahme: true,
        offen: false,
        quelle: 'Testquelle KVG-Prämien-Default (Modellannahme)',
        stand: '2026-12-16',
      },
      elAnmeldungFrist: {
        monate: 6,
        quelle: 'Art. 12 Abs. 2 ELG (Testquelle)',
        stand: '2026-12-16',
      },
    },
  };
}

function eingabe({
  kanton = 'ZH',
  weg = 'schenkung',
  uebertragungJahr = 2027,
  heimJahr = 2028,
  prognosejahre = 5,
  pflegestufe = 6,
  uebrigesReinvermoegenChf = 10000,
  verkehrswertChf = 800000,
  hypothekChf = 0,
} = {}) {
  return {
    kanton,
    liegenschaft: {
      verkehrswertChf,
      steuerwertChf: 500000,
      hypothekChf,
    },
    weg,
    uebertragung: { jahr: uebertragungJahr, gegenleistungChf: 0 },
    heimEintritt: { jahr: heimJahr },
    erbfall: { jahr: heimJahr + prognosejahre - 1 },
    konstellation: { beziehung: 'direktes-kind', zivilstand: 'verwitwet' },
    finanz: {
      ahvIvRenteChfJahr: 25000,
      pkRenteChfJahr: 20000,
      uebrigesReinvermoegenChf,
    },
    nutzung: { form: 'selbstbewohnt', wohnrecht: 'keins' },
    annahmen: {
      pflegestufe,
      hotellerieBetreuungChfTag: 100,
      prognosejahre,
      bemessungssatzModus: 'kanton',
    },
  };
}

function zeileFuer(ergebnis, jahr) {
  const zeile = ergebnis.reihe.find((eintrag) => eintrag.jahr === jahr);
  assert.ok(zeile, `Zeile für ${jahr} fehlt`);
  return zeile;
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

// T6.4 — EL ohne Haus (Schenkung vor Heimeintritt): das Haus zählt nicht
// mehr, aber der verschenkte Netto-Wert wird angerechnet (Art. 9a Abs. 3
// i.V.m. Art. 11a Abs. 2 ELG, Art. 17e ELV; Nutzerentscheidung).
test('T6.4: ohne Haus — Schenkungs-Anrechnung 800 000 (ohne Wohnrecht-Vorbehalt) → EL 0', () => {
  const ergebnis = berechneEL({
    eingabe: eingabe({
      kanton: 'ZH',
      weg: 'schenkung',
      uebertragungJahr: 2027,
      heimJahr: 2028,
    }),
    kantonModell: zhFixture(),
    bundModell: bundFixture(),
  });

  const zeile2028 = zeileFuer(ergebnis, 2028);
  assert.equal(zeile2028.hausImVermoegen, false);
  // Art. 17e ELV: Schenkungsjahr und Folgejahr ohne Abzug (Abzüge 0);
  // ohne Wohnrecht-Vorbehalt ist die Basis der volle Netto-Wert.
  assert.equal(zeile2028.schenkungAnrechnung.wert, 800000);
  assert.equal(zeile2028.vermoegen.wert, 810000);
  assert.match(zeile2028.schenkungAnrechnung.quelle, /Art\. 17e ELV/);
  assert.doesNotMatch(zeile2028.schenkungAnrechnung.quelle, /Wohnrecht-Kapitalwert/);
  assert.equal(zeile2028.anspruch.wert, false);
  assert.equal(zeile2028.elAnspruch.wert, 0);
});

// T6.4b — Art.-17e-ELV-Abbau: je Jahr seit der Schenkung (ab dem übernächsten)
// 10 000 weniger.
test('T6.4b: Schenkungs-Anrechnung sinkt um 10 000 je Jahr — 2032 noch 760 000', () => {
  const ergebnis = berechneEL({
    eingabe: eingabe({
      kanton: 'ZH',
      weg: 'schenkung',
      uebertragungJahr: 2027,
      heimJahr: 2032,
      prognosejahre: 5,
    }),
    kantonModell: zhFixture(),
    bundModell: bundFixture(),
  });
  // 2032: Abzüge = 2032 − 2027 − 1 = 4 → 800 000 − 40 000.
  const zeile2032 = zeileFuer(ergebnis, 2032);
  assert.equal(zeile2032.schenkungAnrechnung.wert, 760000);
  assert.match(zeile2032.schenkungAnrechnung.quelle, /40'000 vermindert/);
});

// T6.5a — Bewohnt + eigentümlich, nicht im Heim (Stichtag vor Eintritt):
// Art. 9a Abs. 2 ELG (Haus draussen aus der Schwelle, Hypothek ausser Acht)
// und Art. 11 Abs. 1 lit. c ELG (im Verzehr nur Netto-Wert über 112 500).
test('T6.5a: bewohnt + eigentümlich vor Heimeintritt — Schwelle ohne Haus/Hypothek, Verzehr nur über 112 500 netto', () => {
  function vorEintritt({ verkehrswertChf, hypothekChf }) {
    return berechneELJahr({
      eingabe: eingabe({
        kanton: 'ZH',
        weg: 'erbfall',
        uebertragungJahr: 2035,
        heimJahr: 2028,
        uebrigesReinvermoegenChf: 10000,
        verkehrswertChf,
        hypothekChf,
      }),
      kantonModell: zhFixture(),
      bundModell: bundFixture(),
      jahr: 2027,
    });
  }

  // (i) Haus 800 000, Hypothek 200 000.
  const gross = vorEintritt({ verkehrswertChf: 800000, hypothekChf: 200000 });
  assert.equal(gross.hausBewohnt, true);
  assert.equal(gross.hausEigentuemer, true);
  assert.equal(gross.hausImVermoegen, false);
  assert.equal(gross.vermoegen.wert, 10000, 'Schwelle: Haus draussen, Hypothek ausser Acht');
  assert.equal(
    gross.vermoegenFuerVerzehr.wert,
    10000 + Math.max(0, 800000 - 200000 - 112500),
  );
  assert.equal(gross.vermoegenFuerVerzehr.wert, 497500);
  assert.equal(gross.verzehrBasis.wert, 467500);
  assert.equal(gross.vermoegensverzehr.wert, 93500);
  assert.equal(gross.anspruch.wert, true);
  assert.equal(gross.elAnspruch.wert, 0, '106 660 − 45 000 − 93 500 < 0 → 0');

  // (ii) Haus 300 000, Hypothek 200 000 (netto 100 000 ≤ 112 500).
  const klein = vorEintritt({ verkehrswertChf: 300000, hypothekChf: 200000 });
  assert.equal(klein.vermoegen.wert, 10000);
  assert.equal(klein.vermoegenFuerVerzehr.wert, 10000);
  assert.equal(klein.vermoegensverzehr.wert, 0);
  assert.equal(klein.elAnspruch.wert, 61660);

  // (iii) Haus 400 000, ohne Hypothek.
  const mittel = vorEintritt({ verkehrswertChf: 400000, hypothekChf: 0 });
  assert.equal(mittel.vermoegenFuerVerzehr.wert, 10000 + 400000 - 112500);
  assert.equal(mittel.vermoegenFuerVerzehr.wert, 297500);
  assert.equal(mittel.verzehrBasis.wert, 267500);
  assert.equal(mittel.vermoegensverzehr.wert, 53500);
  assert.equal(mittel.elAnspruch.wert, 8160);
});

// T6.5b — Nach lebzeitiger Übertragung (Schenkung): Eigentum weg, Haus zählt
// gar nicht; der verschenkte Netto-Wert wird angerechnet (Art. 11a/17e ELG/
// ELV) und kippt mit 610 000 den Anspruch. Das vorbehaltene Wohnrecht wird
// nicht angerechnet (Vollzugspraxis: unveräusserlich, nicht verwertbar).
test('T6.5b: nach Schenkung zählt das Haus nicht, aber die Schenkungs-Anrechnung 600 000 kippt den Anspruch → EL 0', () => {
  const ergebnis = berechneEL({
    eingabe: {
      ...eingabe({
        kanton: 'ZH',
        weg: 'schenkung',
        uebertragungJahr: 2027,
        heimJahr: 2028,
        uebrigesReinvermoegenChf: 10000,
        verkehrswertChf: 800000,
        hypothekChf: 200000,
      }),
      nutzung: { form: 'selbstbewohnt', wohnrecht: 'wohnrecht' },
    },
    kantonModell: zhFixture(),
    bundModell: bundFixture(),
  });

  const zeile2028 = zeileFuer(ergebnis, 2028);
  assert.equal(zeile2028.hausEigentuemer, false);
  assert.equal(zeile2028.hausBewohnt, false);
  assert.equal(zeile2028.hausImVermoegen, false);
  // Schenkungs-Anrechnung: 800 000 − 200 000 Hypothek = 600 000.
  assert.equal(zeile2028.schenkungAnrechnung.wert, 600000);
  assert.match(zeile2028.vermoegen.quelle, /Schenkungs-Anrechnung/);
  assert.equal(zeile2028.vermoegen.wert, 610000);
  assert.equal(zeile2028.anspruch.wert, false);
  assert.equal(zeile2028.elAnspruch.wert, 0);
  // Das Wohnrecht ändert an der Vermögensbemessung nichts (nicht angerechnet).
  const ohneWohnrecht = berechneEL({
    eingabe: eingabe({
      kanton: 'ZH',
      weg: 'schenkung',
      uebertragungJahr: 2027,
      heimJahr: 2028,
      uebrigesReinvermoegenChf: 10000,
      verkehrswertChf: 800000,
      hypothekChf: 200000,
    }),
    kantonModell: zhFixture(),
    bundModell: bundFixture(),
  });
  assert.equal(ohneWohnrecht.reihe[0].vermoegen.wert, 610000);
  assert.equal(ohneWohnrecht.reihe[0].elAnspruch.wert, 0);
});

// T6.5d — Das Wohnrecht bleibt ohne Vermögenswirkung (Vollzugspraxis,
// Nutzerentscheidung); auch im Erbfall.
test('T6.5d: Wohnrecht ohne Vermögenswirkung — Erbfall und lebzeitige Übertragung identisch', () => {
  const erbfallMitWohnrecht = berechneEL({
    eingabe: {
      ...eingabe({
        kanton: 'ZH',
        weg: 'erbfall',
        heimJahr: 2028,
        uebrigesReinvermoegenChf: 10000,
        verkehrswertChf: 800000,
        hypothekChf: 200000,
      }),
      nutzung: { form: 'selbstbewohnt', wohnrecht: 'wohnrecht' },
    },
    kantonModell: zhFixture(),
    bundModell: bundFixture(),
  });
  for (const zeile of erbfallMitWohnrecht.reihe) {
    assert.equal(zeile.schenkungAnrechnung.wert, 0);
  }

  const schenkungMitWohnrecht = berechneEL({
    eingabe: {
      ...eingabe({
        kanton: 'ZH',
        weg: 'schenkung',
        uebertragungJahr: 2027,
        heimJahr: 2028,
        uebrigesReinvermoegenChf: 10000,
        verkehrswertChf: 800000,
        hypothekChf: 200000,
      }),
      nutzung: { form: 'selbstbewohnt', wohnrecht: 'wohnrecht' },
    },
    kantonModell: zhFixture(),
    bundModell: bundFixture(),
  });
  const schenkungOhneWohnrecht = berechneEL({
    eingabe: eingabe({
      kanton: 'ZH',
      weg: 'schenkung',
      uebertragungJahr: 2027,
      heimJahr: 2028,
      uebrigesReinvermoegenChf: 10000,
      verkehrswertChf: 800000,
      hypothekChf: 200000,
    }),
    kantonModell: zhFixture(),
    bundModell: bundFixture(),
  });
  // Mit und ohne Wohnrecht identische Vermögensbemessung.
  assert.equal(
    schenkungMitWohnrecht.reihe[0].vermoegen.wert,
    schenkungOhneWohnrecht.reihe[0].vermoegen.wert,
  );
  assert.equal(schenkungMitWohnrecht.reihe[0].vermoegen.wert, 610000);
});

// T6.5c — Heimeintritt-Übergang (Erbfall-Weg ab Eintrittsjahr): Bewohnung endet,
// unbewohntes Eigentum zählt netto voll → Vermögen 610 000 ≥ 100 000, EL 0.
test('T6.5c: Heimeintritt beendet Bewohnung — Reinvermögen 610 000 netto → EL 0 je Heimjahr', () => {
  const ergebnis = berechneEL({
    eingabe: eingabe({
      kanton: 'ZH',
      weg: 'erbfall',
      uebertragungJahr: 2035,
      heimJahr: 2028,
      uebrigesReinvermoegenChf: 10000,
      verkehrswertChf: 800000,
      hypothekChf: 200000,
    }),
    kantonModell: zhFixture(),
    bundModell: bundFixture(),
  });

  for (const zeile of ergebnis.reihe) {
    assert.equal(zeile.hausEigentuemer, true, `${zeile.jahr}: noch Eigentum`);
    assert.equal(zeile.hausBewohnt, false, `${zeile.jahr}: ab Eintritt nicht mehr bewohnt`);
    assert.equal(zeile.hausImVermoegen, true);
    assert.equal(zeile.vermoegen.wert, 610000);
    assert.equal(zeile.anspruch.wert, false);
    assert.equal(zeile.vermoegensverzehr.wert, 0);
    assert.equal(zeile.elAnspruch.wert, 0);
  }
  const zeile2028 = zeileFuer(ergebnis, 2028);
  assert.match(zeile2028.bewohnung.quelle, /Art\. 9a Abs\. 2/);
  assert.match(zeile2028.bewohnung.quelle, /Art\. 11 Abs\. 1 lit\. c/);
  assert.equal(zeile2028.bewohnung.stand, '2026-01-01');
  assert.match(zeile2028.vermoegen.quelle, /Art\. 9a Abs\. 2/);
  assert.match(zeile2028.vermoegen.quelle, /SR 831\.30/);
  assert.equal(zeile2028.vermoegen.stand, '2026-01-01');
});

// T6.6 — Vermögensverzehr unterhalb der Schwelle (90 000, ausdrücklich ohne Liegenschaft).
test('T6.6: Vermögen 90 000 ohne Liegenschaft → Verzehr 12 000/Jahr, EL 49 660/Jahr', () => {
  const ergebnis = berechneEL({
    eingabe: eingabe({
      kanton: 'ZH',
      weg: 'schenkung',
      uebertragungJahr: 2027,
      heimJahr: 2028,
      uebrigesReinvermoegenChf: 90000,
      verkehrswertChf: 0,
      hypothekChf: 0,
    }),
    kantonModell: zhFixture(),
    bundModell: bundFixture(),
  });

  const zeile2028 = zeileFuer(ergebnis, 2028);
  assert.equal(zeile2028.anspruch.wert, true);
  assert.equal(zeile2028.vermoegen.wert, 90000);
  // Freibetrag 30 000 → Basis 60 000 × 1/5 = 12 000.
  assert.equal(zeile2028.vermoegensverzehr.wert, 12000);
  assert.equal(zeile2028.einnahmen.wert, 45000 + 12000);
  assert.equal(zeile2028.elAnspruch.wert, 106660 - 45000 - 12000);
  assert.equal(zeile2028.elAnspruch.wert, 49660);
});

// T6.7 — Tagestaxe-Deckel: ZH fix 268, BE je Pflegestufe.
test('T6.7: Tagestaxe-Deckel — ZH min(280, 268) = 268, min(250, 268) = 250; BE je Stufe 180.55–203.55', () => {
  const zuViel = berechneEL({
    eingabe: eingabe({ kanton: 'ZH' }),
    kantonModell: zhFixture(),
    bundModell: bundFixture(),
    heimTagestaxeChfTag: 280,
  });
  assert.equal(zeileFuer(zuViel, 2028).tagestaxeAnrechenbar.wert, 268);

  const darunter = berechneEL({
    eingabe: eingabe({ kanton: 'ZH' }),
    kantonModell: zhFixture(),
    bundModell: bundFixture(),
    heimTagestaxeChfTag: 250,
  });
  assert.equal(zeileFuer(darunter, 2028).tagestaxeAnrechenbar.wert, 250);

  for (let stufe = 1; stufe <= 12; stufe += 1) {
    const be = berechneEL({
      eingabe: eingabe({ kanton: 'BE', pflegestufe: stufe }),
      kantonModell: beFixture(),
      bundModell: bundFixture(),
      heimTagestaxeChfTag: 999,
    });
    const zeile = zeileFuer(be, 2028);
    assert.equal(zeile.tagestaxeAnrechenbar.wert, BE_TAGESTAXE[stufe - 1]);
    assert.ok(zeile.tagestaxeAnrechenbar.wert >= 180.55);
    assert.ok(zeile.tagestaxeAnrechenbar.wert <= 203.55);
  }
});

// T6.8 — Vermögensschwelle-Grenzfälle (Art. 9a ELG, «unterhalb»).
test('T6.8: Schwelle-Grenzen — 99 999 → EL > 0; 100 000 → EL 0; 100 001 → EL 0', () => {
  function elBeiVermoegen(betrag) {
    const ergebnis = berechneEL({
      eingabe: eingabe({
        kanton: 'ZH',
        weg: 'schenkung',
        uebertragungJahr: 2027,
        heimJahr: 2028,
        uebrigesReinvermoegenChf: betrag,
        verkehrswertChf: 0,
        hypothekChf: 0,
      }),
      kantonModell: zhFixture(),
      bundModell: bundFixture(),
    });
    return zeileFuer(ergebnis, 2028);
  }

  const unter = elBeiVermoegen(99999);
  assert.equal(unter.anspruch.wert, true);
  assert.ok(unter.elAnspruch.wert > 0);

  const exakt = elBeiVermoegen(100000);
  assert.equal(exakt.anspruch.wert, false);
  assert.equal(exakt.vermoegensverzehr.wert, 0, 'Gate schlägt vor der Verzehr-Berechnung');
  assert.equal(exakt.elAnspruch.wert, 0);

  const ueber = elBeiVermoegen(100001);
  assert.equal(ueber.anspruch.wert, false);
  assert.equal(ueber.vermoegensverzehr.wert, 0);
  assert.equal(ueber.elAnspruch.wert, 0);
});

// T6.9 — 6-Monats-Regel als vereinfachter Hinweis, Bezug ab Eintrittsjahr.
test('T6.9: EL-Bezug ab Eintrittsjahr und vereinfachter 6-Monats-Hinweis (Art. 12 Abs. 2 ELG)', () => {
  const ergebnis = berechneEL({
    eingabe: eingabe({ kanton: 'ZH', heimJahr: 2028, verkehrswertChf: 0 }),
    kantonModell: zhFixture(),
    bundModell: bundFixture(),
  });

  assert.equal(ergebnis.reihe[0].jahr, 2028);
  assert.ok(zeileFuer(ergebnis, 2028).elAnspruch.wert > 0);

  const hinweis = ergebnis.hinweise.find(
    (eintrag) => eintrag.regel === '6-monats-regel',
  );
  assert.ok(hinweis, '6-Monats-Hinweis fehlt');
  assert.match(hinweis.text, /6 Monaten/);
  assert.match(hinweis.text, /Art\. 12 Abs\. 2 ELG/);
  assert.match(hinweis.text, /2028/);
  assert.ok(hinweis.quelle.trim().length > 0);
  assert.ok(hinweis.stand.trim().length > 0);
});

// T6.10 — Provenance-Scan über das Ergebnis und offene Parameter in den Daten.
test('T6.10: jeder Ergebniswert trägt quelle/stand; Annahmen sind in be.json, zh.json und bund.json markiert', async () => {
  const faelle = [
    berechneEL({
      eingabe: eingabe({ kanton: 'ZH' }),
      kantonModell: zhFixture(),
      bundModell: bundFixture(),
    }),
    berechneEL({
      eingabe: eingabe({
        kanton: 'BE',
        weg: 'erbfall',
        uebertragungJahr: 2035,
      }),
      kantonModell: beFixture(),
      bundModell: bundFixture(),
    }),
  ];
  for (const ergebnis of faelle) {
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
  }

  const be = JSON.parse(await readFile(path.join(KANTONE, 'be.json'), 'utf8'));
  const zh = JSON.parse(await readFile(path.join(KANTONE, 'zh.json'), 'utf8'));
  const bund = JSON.parse(await readFile(path.join(DATA, 'bund.json'), 'utf8'));

  for (const modell of [be, zh]) {
    const auslagen = modell.parameter.persoenlicheAuslagen;
    assert.equal(auslagen.annahme, true, `${modell.kanton}: persönliche Auslagen als Annahme`);
    assert.ok(auslagen.quelle.trim().length > 0);
    assert.ok(auslagen.stand.trim().length > 0);
    const verzehr = modell.parameter.vermoegensverzehrImHeim;
    assert.equal(verzehr.annahme, true, `${modell.kanton}: Verzehr-Satz als Annahme`);
    assert.ok(verzehr.quelle.trim().length > 0);
    assert.ok(verzehr.stand.trim().length > 0);
  }
  const kvg = bund.parameter.kvgPraemieDefault;
  assert.equal(kvg.annahme, true, 'KVG-Default als Annahme');
  assert.ok(kvg.quelle.trim().length > 0);
  assert.ok(kvg.stand.trim().length > 0);
  const faktor = bund.parameter.anerkanntePflegekostenFaktor;
  assert.equal(faktor.annahme, true, 'Pflegekosten-Faktor als Annahme');
  assert.ok(faktor.quelle.trim().length > 0);
  assert.ok(faktor.stand.trim().length > 0);
  const bewohnung = bund.parameter.elHeimeintrittBewohnung;
  assert.equal(bewohnung.annahme, true, 'Bewohnungswechsel im Jahresraster als Annahme');
  assert.match(bewohnung.quelle, /SR 831\.30/);
  assert.ok(bewohnung.stand.trim().length > 0);
});

// T6.11 — Rechtstand-Pins gegen bund.json, be.json und zh.json.
test('T6.11: Rechtstand-Pins — OKP 9.60–115.20, Deckel 23.00, Schwelle 100 000, Verzehr 1/15, 1/10, max 1/5, Liegenschafts-Freibetrag 112 500, Quellen SR 831.30/831.301', async () => {
  const be = JSON.parse(await readFile(path.join(KANTONE, 'be.json'), 'utf8'));
  const zh = JSON.parse(await readFile(path.join(KANTONE, 'zh.json'), 'utf8'));
  const bund = JSON.parse(await readFile(path.join(DATA, 'bund.json'), 'utf8'));

  assert.equal(bund.parameter.okpPlateaus.werteChfTag[0], 9.6);
  assert.equal(bund.parameter.okpPlateaus.werteChfTag[11], 115.2);
  assert.equal(bund.parameter.eigenanteilMaxChfTag.chfTag, 23);
  assert.equal(bund.parameter.elFreibetragChf.chf, 30000);
  assert.equal(bund.parameter.vermoegensschwelleChf.chf, 100000);
  assert.match(bund.parameter.vermoegensschwelleChf.quelle, /Art\. 9a Abs\. 1 und Abs\. 2/);
  assert.match(bund.parameter.vermoegensschwelleChf.quelle, /SR 831\.30/);
  assert.match(bund.parameter.vermoegensschwelleChf.quelle, /Fedlex eli\/cc\/2007\/804\/20260101/);
  const liegenschaftFreibetrag = bund.parameter.elLiegenschaftFreibetragChf;
  assert.equal(liegenschaftFreibetrag.chf, 112500);
  assert.equal(liegenschaftFreibetrag.stand, '2026-01-01');
  assert.match(liegenschaftFreibetrag.quelle, /Art\. 11 Abs\. 1 lit\. c ELG/);
  assert.match(liegenschaftFreibetrag.quelle, /SR 831\.30/);
  assert.match(liegenschaftFreibetrag.quelle, /Fedlex eli\/cc\/2007\/804\/20260101/);
  assert.match(liegenschaftFreibetrag.quelle, /Art\. 9a Abs\. 2 ELG/);
  const bewohnung = bund.parameter.elHeimeintrittBewohnung;
  assert.equal(bewohnung.annahme, true);
  assert.equal(bewohnung.stand, '2026-01-01');
  assert.match(bewohnung.quelle, /Art\. 9a Abs\. 2 und Art\. 11 Abs\. 1 lit\. c ELG/);
  assert.match(bewohnung.quelle, /SR 831\.30/);
  assert.match(bewohnung.quelle, /Fedlex eli\/cc\/2007\/804\/20260101/);
  assert.equal(bund.parameter.vermoegensverzehrObergrenze.faktor, '1/5');
  assert.match(bund.parameter.vermoegensverzehrObergrenze.quelle, /Art\. 11/);
  assert.match(bund.parameter.vermoegensverzehrObergrenze.quelle, /SR 831\.30/);
  assert.equal(bund.parameter.vermoegensverzehrSaetze.basis, '1/15');
  assert.equal(bund.parameter.vermoegensverzehrSaetze.altersrentner, '1/10');
  assert.equal(bund.parameter.vermoegensverzehrSaetze.obergrenzeHeim, '1/5');
  assert.match(bund.parameter.vermoegensverzehrSaetze.quelle, /Art\. 11 Abs\. 1 lit\. c/);
  assert.match(bund.parameter.vermoegensverzehrSaetze.quelle, /Art\. 11 Abs\. 2|Abs\. 2 ELG/);
  assert.match(bund.parameter.vermoegensverzehrSaetze.quelle, /SR 831\.30/);
  assert.match(bund.parameter.elVermoegenStichtag.quelle, /ELV/);
  assert.match(bund.parameter.elVermoegenStichtag.quelle, /SR 831\.301/);
  assert.equal(bund.parameter.eigenmietwertEnde.datum, '2029-01-01');
  assert.equal(bund.parameter.kvgPraemieDefault.chfJahr, 5000);
  assert.equal(bund.parameter.anerkanntePflegekostenFaktor.faktor, 2.0);

  const beTaxe = be.parameter.elTagestaxeHoechstbetrag;
  assert.equal(beTaxe.art, 'je-pflegestufe');
  assert.equal(beTaxe.werte.length, 12);
  for (const wert of beTaxe.werte) {
    assert.ok(wert >= 180.55 && wert <= 203.55);
  }
  assert.equal(beTaxe.quelle, 'BSV-Mitteilungen Nr. 497 (2025)');

  const zhTaxe = zh.parameter.elTagestaxeHoechstbetrag;
  assert.equal(zhTaxe.art, 'fix');
  assert.equal(zhTaxe.wert, 268);
  assert.equal(zhTaxe.quelle, 'BSV-Mitteilungen Nr. 497 (2025)');

  for (const modell of [be, zh]) {
    assert.equal(modell.parameter.vermoegensverzehrImHeim.faktor, '1/5');
  }
});

// E10 — dynamischer Vermögensverzehr je Jahr auf dem laufenden Stand.
test('T6.12: dynamischer Verzehr ZH 90 000 — 4 Heimjahre: Verzehr/EL/StandEnde je Jahr', () => {
  const ergebnis = berechneEL({
    eingabe: eingabe({
      kanton: 'ZH',
      weg: 'schenkung',
      uebertragungJahr: 2027,
      heimJahr: 2028,
      prognosejahre: 5,
      uebrigesReinvermoegenChf: 90000,
      verkehrswertChf: 0,
      hypothekChf: 0,
    }),
    kantonModell: zhFixture(),
    bundModell: bundFixture(),
  });

  assert.deepEqual(
    ergebnis.reihe.map((zeile) => zeile.jahr),
    [2028, 2029, 2030, 2031],
  );
  assert.equal(ergebnis.reihe.length, 4, 'Reihen-Länge = prognosejahre − 1');
  const erwartet = {
    2028: { verzehr: 12000, el: 49660, ende: 78000 },
    2029: { verzehr: 9600, el: 52060, ende: 68400 },
    2030: { verzehr: 7680, el: 53980, ende: 60720 },
    2031: { verzehr: 6144, el: 55516, ende: 54576 },
  };
  for (const [jahr, werte] of Object.entries(erwartet)) {
    const zeile = zeileFuer(ergebnis, Number(jahr));
    assert.equal(zeile.vermoegensverzehr.wert, werte.verzehr, `${jahr}: Verzehr`);
    assert.equal(zeile.elAnspruch.wert, werte.el, `${jahr}: EL`);
    assert.equal(zeile.vermoegensstandEnde.wert, werte.ende, `${jahr}: StandEnde`);
  }
});

// T6.13 — Schwelle exakt 100 000 im ersten Jahr, danach unterhalb.
test('T6.13: BE exakt 100 000 — 2028 kein Anspruch (Selbstdefizit 4 544.8), 2029 Anspruch (Verzehr 13 091.04, EL 25 044.71)', () => {
  const ergebnis = berechneEL({
    // Erbfall ohne Liegenschaft: keine Schenkungs-Anrechnung, kein Haus —
    // die Schwelle folgt allein dem flüssigen Stand.
    eingabe: eingabe({
      kanton: 'BE',
      weg: 'erbfall',
      uebertragungJahr: 2027,
      heimJahr: 2028,
      prognosejahre: 5,
      uebrigesReinvermoegenChf: 100000,
      verkehrswertChf: 0,
      hypothekChf: 0,
    }),
    kantonModell: beFixture(),
    bundModell: bundFixture(),
    heimkostenChfJahr: 40704.8,
  });

  assert.equal(ergebnis.reihe.length, 4, 'Reihen-Länge = prognosejahre − 1');
  const zeile2028 = zeileFuer(ergebnis, 2028);
  assert.equal(zeile2028.anspruch.wert, false, '2028: Art. 9a Abs. 1 (exakt 100 000)');
  assert.ok(Math.abs(zeile2028.selbstdefizit.wert - 4544.8) < 1e-6);
  assert.ok(Math.abs(zeile2028.vermoegensstandEnde.wert - 95455.2) < 1e-6);

  const zeile2029 = zeileFuer(ergebnis, 2029);
  assert.equal(zeile2029.anspruch.wert, true);
  assert.ok(Math.abs(zeile2029.vermoegensverzehr.wert - 13091.04) < 1e-6);
  assert.ok(Math.abs(zeile2029.elAnspruch.wert - 25044.71) < 1e-6);
});

// T6.14 — D5-Verwertung: flüssiges Vermögen reicht nicht → Haus wird
// verwertet, der Erlös zahlt die Heimkosten; EL erst nach Unterschreiten
// der Schwelle.
test('T6.14: Verwertung — Stand 3 000, Haus 100 000 → Haus verwertet, StandEnde 98 455.2; 2029 EL-Anspruch', () => {
  const ergebnis = berechneEL({
    eingabe: eingabe({
      kanton: 'BE',
      weg: 'erbfall',
      uebertragungJahr: 2028,
      heimJahr: 2028,
      prognosejahre: 5,
      uebrigesReinvermoegenChf: 3000,
      verkehrswertChf: 100000,
      hypothekChf: 0,
    }),
    kantonModell: beFixture(),
    bundModell: bundFixture(),
    heimkostenChfJahr: 40704.8,
  });

  const zeile2028 = zeileFuer(ergebnis, 2028);
  assert.equal(zeile2028.anspruch.wert, false, 'Haus 100 000 in der Schwelle → kein Anspruch');
  assert.ok(Math.abs(zeile2028.selbstdefizit.wert - 4544.8) < 1e-6);
  assert.equal(zeile2028.vermoegensstandAnfang.wert, 3000);
  // Verwertung (D5): Haus 100 000 in die Kasse, Selbstdefizit bezahlt.
  assert.ok(Math.abs(zeile2028.vermoegensstandEnde.wert - 98455.2) < 1e-6);
  assert.equal(zeile2028.restdefizit.wert, 0);
  assert.equal(zeile2028.liegenschaftswertEnde.wert, 0);
  assert.equal(zeile2028.vermoegen.wert, 103000);
  assert.ok(
    zeile2028.kennzeichnung.some((k) => k.art === 'liegenschaft-verwertet'),
    'Kennzeichnung liegenschaft-verwertet fehlt',
  );

  // 2029: Vermögen unter der Schwelle → EL-Anspruch mit Vermögensverzehr.
  const zeile2029 = zeileFuer(ergebnis, 2029);
  assert.equal(zeile2029.anspruch.wert, true, 'unter der Schwelle → EL');
  assert.ok(Math.abs(zeile2029.vermoegensverzehr.wert - 13691.04) < 1e-6);
  assert.ok(Math.abs(zeile2029.elAnspruch.wert - 24444.71) < 1e-6);
  assert.equal(zeile2029.hausImVermoegen, false, 'Haus verwertet — zählt nicht mehr');
});

// T6.14b — Flüssiges Vermögen 0 von Anfang (Nutzerbefund): das Selbstdefizit
// frisst zuerst nichts (kein flüssiges Vermögen), dann wird die Liegenschaft
// verwertet (D5) und zahlt die Heimkosten weiter; bei der Schenkung gibt es
// keine verwertbare Liegenschaft — die Anrechnung sinkt nur um 10 000/Jahr.
test('T6.14b: flüssiges Vermögen 0 — Erbfall verwertet das Haus, Schenkung bleibt auf der Anrechnung', () => {
  // Erbfall: 2028 Verwertung des Hauses 600 000 → flüssiges Vermögen zahlt
  // die Heimkosten; Vermögen sinkt um das Selbstdefizit je Jahr.
  const erbfall = berechneEL({
    eingabe: eingabe({
      kanton: 'BE',
      weg: 'erbfall',
      uebertragungJahr: 2027,
      heimJahr: 2028,
      prognosejahre: 5,
      uebrigesReinvermoegenChf: 0,
      verkehrswertChf: 800000,
      hypothekChf: 200000,
    }),
    kantonModell: beFixture(),
    bundModell: bundFixture(),
    heimkostenChfJahr: 40704.8,
  });
  const ersteErbfall = erbfall.reihe[0];
  assert.equal(ersteErbfall.vermoegensstandAnfang.wert, 0);
  assert.equal(ersteErbfall.vermoegen.wert, 600000);
  assert.ok(Math.abs(ersteErbfall.vermoegensstandEnde.wert - 595455.2) < 1e-6);
  assert.equal(ersteErbfall.restdefizit.wert, 0);
  assert.equal(ersteErbfall.liegenschaftswertEnde.wert, 0);
  assert.ok(
    ersteErbfall.kennzeichnung.some((k) => k.art === 'liegenschaft-verwertet'),
    'Kennzeichnung liegenschaft-verwertet fehlt',
  );
  let erwartet = 595455.2;
  for (const zeile of erbfall.reihe.slice(1)) {
    assert.ok(Math.abs(zeile.vermoegensstandAnfang.wert - erwartet) < 1e-6, `${zeile.jahr}`);
    assert.ok(Math.abs(zeile.vermoegen.wert - erwartet) < 1e-6, `${zeile.jahr}`);
    assert.equal(zeile.hausImVermoegen, false, `${zeile.jahr}: Haus verwertet`);
    assert.equal(zeile.restdefizit.wert, 0);
    erwartet -= zeile.selbstdefizit.wert;
    assert.ok(Math.abs(zeile.vermoegensstandEnde.wert - erwartet) < 1e-6, `${zeile.jahr}`);
  }

  // Schenkung (Annahme Floor 0): das Vermögen bleibt bei 0; der ungedeckte
  // Teil des Selbstdefizits (Restdefizit) wird von Verwandtenunterstützung
  // und Sozialhilfe getragen (beteiligung.js). Die Anrechnung sinkt weiter
  // um 10 000/Jahr (Art. 17e ELV); das Vermögen der Schwelle = Stand +
  // Anrechnung.
  const schenkung = berechneEL({
    eingabe: eingabe({
      kanton: 'BE',
      weg: 'schenkung',
      uebertragungJahr: 2027,
      heimJahr: 2028,
      prognosejahre: 5,
      uebrigesReinvermoegenChf: 0,
      verkehrswertChf: 800000,
      hypothekChf: 200000,
    }),
    kantonModell: beFixture(),
    bundModell: bundFixture(),
    heimkostenChfJahr: 40704.8,
  });
  const anrechnungen = schenkung.reihe.map((zeile) => zeile.schenkungAnrechnung.wert);
  assert.equal(anrechnungen[0], 600000);
  for (let index = 1; index < anrechnungen.length; index += 1) {
    assert.equal(anrechnungen[index], anrechnungen[index - 1] - 10000);
  }
  for (const zeile of schenkung.reihe) {
    assert.equal(zeile.vermoegen.wert, zeile.vermoegensstandAnfang.wert + zeile.schenkungAnrechnung.wert);
    // Je Jahr steht der ungedeckte Teil des Selbstdefizits als Restdefizit
    // bereit (kein verwertbares Vermögen); der Vermögensstand bleibt bei 0.
    assert.equal(
      zeile.vermoegensstandEnde.wert,
      0,
      `${zeile.jahr}: Vermögensstand bleibt bei 0`,
    );
    assert.ok(
      Math.abs(zeile.restdefizit.wert - zeile.selbstdefizit.wert) < 1e-6,
      `${zeile.jahr}: Restdefizit ${zeile.restdefizit.wert} ≠ Selbstdefizit ${zeile.selbstdefizit.wert}`,
    );
    assert.ok(
      zeile.kennzeichnung.some((k) => k.art === 'sozialhilfe'),
      `${zeile.jahr}: Kennzeichnung sozialhilfe fehlt`,
    );
    assert.equal(
      zeile.kennzeichnung.some((k) => k.art === 'schulden'),
      false,
      `${zeile.jahr}: keine Schulden-Kennzeichnung mehr`,
    );
  }
});
