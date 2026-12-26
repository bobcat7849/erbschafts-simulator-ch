// Prognose-Engine und Vergleichsansicht — Ticket #2.8, Testdesign Stage 3
// T8.1–T8.10. Zweistufig: (a) Ereignisfolge mit Engine-Stubs (Reihenfolge,
// Jahresraster, Erbfall-Trunkierung), (b) Integration mit den echten Engines
// #4–#7 auf eingebetteten Fixtures (Design §8).

import test from 'node:test';
import assert from 'node:assert/strict';

import { berechnePrognose, berechneVergleich } from '../public/src/engines/prognose.js';
import { berechneTransfer } from '../public/src/engines/transfer.js';
import { berechneLaufendeKosten } from '../public/src/engines/laufende-kosten.js';
import { berechnePflegeheim } from '../public/src/engines/pflegeheim.js';
import { berechneEL } from '../public/src/engines/el.js';
import { berechneBeteiligung } from '../public/src/engines/beteiligung.js';
import { rendereSvgZeitreihe, rendereErgebnisse } from '../public/src/ui/ergebnisse.js';
import { rundeChf } from '../public/src/eingabe.js';

function w(wert, quelle = 'Testquelle', stand = '2026-12-16') {
  return { wert, quelle, stand };
}

function basisEingabe({
  kanton = 'BE',
  weg = 'schenkung',
  uebertragungJahr = 2027,
  gegenleistungChf = 0,
  heimJahr = 2028,
  erbfallJahr = null,
  prognosejahre = 10,
  verkehrswertChf = 800000,
  steuerwertChf = 500000,
  hypothekChf = 200000,
  hotellerie = 100,
  wohnrecht = 'keins',
} = {}) {
  return {
    kanton,
    liegenschaft: {
      verkehrswertChf,
      steuerwertChf,
      hypothekChf,
    },
    weg,
    uebertragung: { jahr: uebertragungJahr, gegenleistungChf },
    heimEintritt: { jahr: heimJahr },
    erbfall: { jahr: erbfallJahr },
    konstellation: { beziehung: 'direktes-kind', zivilstand: 'verwitwet' },
    finanz: {
      ahvIvRenteChfJahr: 25000,
      pkRenteChfJahr: 20000,
      uebrigesReinvermoegenChf: 10000,
    },
    nutzung: { form: 'selbstbewohnt', wohnrecht },
    annahmen: {
      pflegestufe: 6,
      hotellerieBetreuungChfTag: hotellerie,
      prognosejahre,
      bemessungssatzModus: 'kanton',
    },
  };
}

// (a) Engine-Stubs: isolieren Reihenfolge/Jahresraster der Ereignisfolge.
function erstelleStubs({ einmalig = 100, elBetrag = 50000 } = {}) {
  const calls = {
    transfer: 0,
    laufendeKosten: 0,
    pflegeheim: 0,
    el: 0,
    beteiligung: [],
  };
  const engines = {
    berechneTransfer(eingabe) {
      calls.transfer += 1;
      return {
        weg: eingabe.weg,
        erbSchenkungsSteuer: w(einmalig),
        steuerbareZuwendung: w(0),
        gemischteSchenkung: null,
        handaenderungssteuer: w(0),
        notariatsgebuehr: null,
        grundbuchgebuehr: null,
        grundstueckgewinnsteuer: {
          aufschub: w('vollstaendig'),
          hinweis: '',
          latenteSteuerHinweis: null,
        },
        hinweise: [],
      };
    },
    berechneLaufendeKosten({ eingabe }) {
      calls.laufendeKosten += 1;
      const n = eingabe.annahmen.prognosejahre;
      const heim = eingabe.heimEintritt.jahr;
      const u = eingabe.uebertragung.jahr;
      const reihe = Array.from({ length: n }, (_, i) => {
        const jahr = heim + i;
        return {
          jahr,
          eigentuemer: jahr >= u ? 'kind' : 'elternteil',
          eigenmietwertEffekt: w(0),
          gesamt: w(1000),
          kennzeichnung: null,
        };
      });
      const kum = 1000 * n;
      return {
        reihe,
        kumuliert: {
          elternteil: w(0),
          kind: w(kum),
          gesamt: w(kum),
        },
      };
    },
    berechnePflegeheim({ eingabe }) {
      calls.pflegeheim += 1;
      return {
        pflegestufe: eingabe.annahmen.pflegestufe,
        eigenanteil: w(10),
        hotellerieBetreuung: w(
          eingabe.annahmen.hotellerieBetreuungChfTag - 10,
        ),
      };
    },
    berechneEL({ eingabe }) {
      calls.el += 1;
      const n = eingabe.annahmen.prognosejahre;
      const heim = eingabe.heimEintritt.jahr;
      const u = eingabe.uebertragung.jahr;
      const reihe = Array.from({ length: n }, (_, i) => {
        const jahr = heim + i;
        const eigentuemer = jahr < u;
        return {
          jahr,
          hausEigentuemer: eigentuemer,
          hausImVermoegen: eigentuemer,
          elAnspruch: w(eigentuemer ? 0 : elBetrag),
        };
      });
      const summe = reihe.reduce((s, z) => s + z.elAnspruch.wert, 0);
      return { reihe, kumuliert: w(summe), hinweise: [] };
    },
    berechneBeteiligung({ eingabe, elVerlauf }) {
      const reihe = elVerlauf.reihe;
      calls.beteiligung.push(reihe.map((z) => z.jahr));
      const summe = reihe.reduce((s, z) => s + z.elAnspruch.wert, 0);
      return {
        weg: eingabe.weg,
        elBezuege: w(summe),
        elLetzteJahre: w(summe),
        nachlass: w(eingabe.weg === 'erbfall' ? 610000 : 10000),
        rueckerstattung: w(0),
        pflichtteil: w(eingabe.weg === 'erbfall' ? 305000 : 5000),
        sozialhilfeRueckgriff: w(0),
        hinweise: [],
      };
    },
  };
  return { engines, calls };
}

function zeileFuer(ergebnis, jahr) {
  const zeile = ergebnis.reihe.find((eintrag) => eintrag.jahr === jahr);
  assert.ok(zeile, `Zeile für ${jahr} fehlt`);
  return zeile;
}

// T8.1 — Schenkung vor Heimeintritt (Übertragung 2027), Reihe 2028–2032.
test('T8.1: Schenkung vor Eintritt — Reihe 2028–2032, ohne Haus, EL > 0 je Jahr, Endposition aus kumulierten Reihen + einmalig', () => {
  const { engines } = erstelleStubs();
  const prognose = berechnePrognose({
    eingabe: basisEingabe({
      weg: 'schenkung',
      uebertragungJahr: 2027,
      heimJahr: 2028,
      prognosejahre: 5,
    }),
    kantonModell: { kanton: 'BE', stichtag: '2026-01-01' },
    bundModell: { stichtag: '2026-01-01' },
    engines,
  });

  assert.deepEqual(
    prognose.reihe.map((zeile) => zeile.jahr),
    [2028, 2029, 2030, 2031, 2032],
  );
  for (const zeile of prognose.reihe) {
    assert.equal(zeile.hausImVermoegen, false, `${zeile.jahr}: kein Haus im Vermögen`);
    assert.ok(zeile.el.wert > 0, `${zeile.jahr}: EL > 0`);
    assert.ok(zeile.heimkosten.wert > 0, `${zeile.jahr}: Heimkosten ausgewiesen`);
  }
  assert.equal(prognose.summen.elBezugKumuliert.wert, 5 * 50000);
  assert.equal(prognose.summen.einmaligeSteuernAbgaben.wert, 100);
  assert.equal(prognose.summen.laufendeKostenKumuliert.wert, 5000);

  const reihenSumme = prognose.reihe.reduce(
    (summe, zeile) =>
      summe +
      zeile.jahreskostenNetto.wert,
    0,
  );
  const nachlass = prognose.beteiligung.nachlass.wert;
  const hausNetto = 800000 - 200000;
  const erwarteteEndposition =
    nachlass +
    hausNetto -
    prognose.summen.einmaligeSteuernAbgaben.wert -
    reihenSumme -
    prognose.summen.beteiligungKind.wert;
  assert.equal(prognose.summen.endposition.wert, erwarteteEndposition);
  assert.equal(prognose.summen.endposition.wert, 672400);
});

// T8.2 — Schenkung nach Heimeintritt (2029), gleiche Zahlen.
test('T8.2: Schenkung nach Eintritt — 2028 mit Haus (EL 0), ab 2029 ohne Haus (EL > 0), Summen ≠ T8.1', () => {
  const { engines } = erstelleStubs();
  const eingabeNach = basisEingabe({
    weg: 'schenkung',
    uebertragungJahr: 2029,
    heimJahr: 2028,
    prognosejahre: 5,
  });
  const nach = berechnePrognose({
    eingabe: eingabeNach,
    kantonModell: { kanton: 'BE', stichtag: '2026-01-01' },
    bundModell: { stichtag: '2026-01-01' },
    engines,
  });

  const zeile2028 = zeileFuer(nach, 2028);
  assert.equal(zeile2028.hausImVermoegen, true, '2028: Haus noch Eigentum');
  assert.equal(zeile2028.el.wert, 0, '2028: EL 0 bei Schwellen-Überschreitung');
  for (const jahr of [2029, 2030, 2031, 2032]) {
    const zeile = zeileFuer(nach, jahr);
    assert.equal(zeile.hausImVermoegen, false, `${jahr}: kein Haus mehr`);
    assert.ok(zeile.el.wert > 0, `${jahr}: EL > 0`);
  }
  assert.equal(nach.summen.elBezugKumuliert.wert, 4 * 50000);

  const vor = berechnePrognose({
    eingabe: basisEingabe({
      weg: 'schenkung',
      uebertragungJahr: 2027,
      heimJahr: 2028,
      prognosejahre: 5,
    }),
    kantonModell: { kanton: 'BE', stichtag: '2026-01-01' },
    bundModell: { stichtag: '2026-01-01' },
    engines: erstelleStubs().engines,
  });
  assert.notEqual(
    nach.summen.elBezugKumuliert.wert,
    vor.summen.elBezugKumuliert.wert,
    'FR-004: vor/nach Heimeintritt müssen unterschiedliche Summen liefern',
  );
  assert.notEqual(
    nach.summen.endposition.wert,
    vor.summen.endposition.wert,
  );
});

// T8.3 — Erbfall im Fenster (Tod 2030).
test('T8.3: Erbfall Tod 2030 — Heim/EL bis vor das Todesjahr, 2030 Nachlass + Rückerstattung, 2031–2032 Endmarkierung', () => {
  const { engines, calls } = erstelleStubs();
  const prognose = berechnePrognose({
    eingabe: basisEingabe({
      weg: 'erbfall',
      uebertragungJahr: 2030,
      heimJahr: 2028,
      prognosejahre: 5,
    }),
    kantonModell: { kanton: 'BE', stichtag: '2026-01-01' },
    bundModell: { stichtag: '2026-01-01' },
    engines,
  });

  assert.deepEqual(
    prognose.reihe.filter((z) => z.heimkosten).map((z) => z.jahr),
    [2028, 2029],
  );
  assert.deepEqual(calls.beteiligung.at(-1), [2028, 2029]);

  const zeile2030 = zeileFuer(prognose, 2030);
  assert.equal(zeile2030.heimkosten, null);
  assert.equal(zeile2030.el, null);
  assert.equal(zeile2030.ende, false);
  assert.equal(zeile2030.ereignis?.art, 'erbfall');
  assert.equal(zeile2030.ereignis.nachlass.wert, 610000);
  assert.equal(zeile2030.ereignis.rueckerstattung.wert, 0);
  assert.ok(
    zeile2030.kennzeichnung.some((k) => k.art === 'erbfall-todesjahr'),
  );

  for (const jahr of [2031, 2032]) {
    const zeile = zeileFuer(prognose, jahr);
    assert.equal(zeile.ende, true, `${jahr}: Endmarkierung`);
    assert.equal(zeile.heimkosten, null);
    assert.equal(zeile.el, null);
    assert.ok(
      zeile.kennzeichnung.some((k) => k.art === 'erbfall-reihe-beendet'),
    );
  }
});

// T8.4 — Erbfall vor Heimeintritt (Tod 2026, Eintritt 2028).
test('T8.4: Erbfall vor Eintritt — keine Heim-/EL-Zeilen, Hinweis Inkonsistenz Prognosefenster, nur Nachlass/Rückerstattung', () => {
  const { engines, calls } = erstelleStubs();
  const prognose = berechnePrognose({
    eingabe: basisEingabe({
      weg: 'erbfall',
      uebertragungJahr: 2026,
      heimJahr: 2028,
      prognosejahre: 5,
    }),
    kantonModell: { kanton: 'BE', stichtag: '2026-01-01' },
    bundModell: { stichtag: '2026-01-01' },
    engines,
  });

  assert.equal(calls.pflegeheim, 0, 'kein Heimkosten-Aufruf');
  assert.equal(calls.el, 0, 'kein Heim-EL-Aufruf');
  assert.deepEqual(calls.beteiligung.at(-1), []);
  for (const zeile of prognose.reihe) {
    assert.equal(zeile.heimkosten, null);
    assert.equal(zeile.el, null);
    assert.equal(zeile.ereignis, undefined);
  }
  const hinweis = prognose.hinweise.find(
    (eintrag) => eintrag.regel === 'erbfall-vor-heimeintritt',
  );
  assert.ok(hinweis, 'Hinweis auf Inkonsistenz fehlt');
  assert.match(hinweis.text, /Inkonsistenz/);
  assert.match(hinweis.text, /Prognosefenster/);
  assert.equal(prognose.beteiligung.nachlass.wert, 610000);
  assert.equal(typeof prognose.beteiligung.rueckerstattung.wert, 'number');
  assert.equal(prognose.summen.endposition.wert, 610000 - 100 - 5000);
});

// T8.5 — Strukturbruch 2029 (C-002) mit echter Laufende-Kosten-Engine.
function lkBeFixture() {
  return {
    kanton: 'BE',
    stichtag: '2026-01-01',
    parameter: {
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
    },
  };
}

function lkBundFixture() {
  return {
    stichtag: '2026-01-01',
    parameter: {
      eigenmietwertEnde: {
        datum: '2029-01-01',
        quelle: 'Testquelle Eigenmietwert-Ende',
        stand: '2026-12-16',
      },
      eigenmietwertProzentsatz: {
        prozent: 3.0,
        grenzsteuersatzProzent: 20,
        basis: 'verkehrswert',
        quelle: 'Testquelle Eigenmietwert-Prozentsatz (Modellannahme)',
        stand: '2026-12-16',
      },
      unterhaltsVersicherungsPauschale: {
        chfJahr: 6000,
        quelle: 'Testquelle Unterhalts-/Versicherungspauschale (Modellannahme)',
        stand: '2026-12-16',
      },
    },
  };
}

test('T8.5: Strukturbruch 2029 — Eigenmietwert 2028 > 0, ab 2029 = 0 und Zeile als Modellgrenze gekennzeichnet', () => {
  const { engines } = erstelleStubs();
  const probe = berechnePrognose({
    eingabe: basisEingabe({
      weg: 'schenkung',
      uebertragungJahr: 2027,
      heimJahr: 2028,
      prognosejahre: 5,
    }),
    kantonModell: lkBeFixture(),
    bundModell: lkBundFixture(),
    // berechneLaufendeKosten bewusst nicht gestubbt: echte Engine #5.
    engines: {
      berechneTransfer: engines.berechneTransfer,
      berechnePflegeheim: engines.berechnePflegeheim,
      berechneEL: engines.berechneEL,
      berechneBeteiligung: engines.berechneBeteiligung,
    },
  });

  assert.ok(zeileFuer(probe, 2028).eigenmietwertEffekt.wert > 0);
  for (const jahr of [2029, 2030, 2031, 2032]) {
    const zeile = zeileFuer(probe, jahr);
    assert.equal(zeile.eigenmietwertEffekt.wert, 0, `${jahr}: EM 0`);
    const marker = zeile.kennzeichnung.find(
      (k) => k.art === 'modellgrenze-eigenmietwert',
    );
    assert.ok(marker, `${jahr}: Modellgrenze-Kennzeichnung fehlt`);
    assert.match(marker.text, /Modellgrenze/);
    assert.match(marker.text, /C-002/);
    assert.match(marker.text, /2029-01-01/);
  }
});

// T8.6 — Prognosejahre einstellbar (E4/FR-016), Default 10.
test('T8.6: Prognosejahre einstellbar — 3 Jahre → 2028–2030, Summen Teilsummen; ohne Eingabe Default 10', () => {
  const { engines } = erstelleStubs();
  const drei = berechnePrognose({
    eingabe: basisEingabe({
      weg: 'schenkung',
      uebertragungJahr: 2027,
      heimJahr: 2028,
      prognosejahre: 3,
    }),
    kantonModell: { kanton: 'BE', stichtag: '2026-01-01' },
    bundModell: { stichtag: '2026-01-01' },
    engines,
  });
  assert.deepEqual(
    drei.reihe.map((zeile) => zeile.jahr),
    [2028, 2029, 2030],
  );
  assert.equal(drei.summen.laufendeKostenKumuliert.wert, 3000);
  assert.equal(drei.summen.elBezugKumuliert.wert, 3 * 50000);
  assert.equal(
    drei.summen.elBezugKumuliert.wert,
    drei.reihe.reduce((s, z) => s + z.el.wert, 0),
  );

  const ohneEingabe = basisEingabe({
    weg: 'schenkung',
    uebertragungJahr: 2027,
    heimJahr: 2028,
  });
  delete ohneEingabe.annahmen.prognosejahre;
  const zehn = berechnePrognose({
    eingabe: ohneEingabe,
    kantonModell: { kanton: 'BE', stichtag: '2026-01-01' },
    bundModell: { stichtag: '2026-01-01' },
    engines: erstelleStubs().engines,
  });
  assert.deepEqual(
    zehn.reihe.map((zeile) => zeile.jahr),
    Array.from({ length: 10 }, (_, index) => 2028 + index),
  );
  assert.equal(zehn.prognosejahre, 10);
  assert.equal(zehn.summen.laufendeKostenKumuliert.wert, 10 * 1000);
  assert.equal(zehn.summen.elBezugKumuliert.wert, 10 * 50000);
});

// T8.3b — Erbjahr getrennt vom Schenkungsjahr (FR-004): erbfall.jahr steuert
// das Todesjahr, uebertragung.jahr bleibt die lebzeitige Übertragung.
test('T8.3b: erbfall.jahr ausserhalb des Fensters — keine Erbfall-Zeile im Prognosefenster', () => {
  const { engines } = erstelleStubs();
  const prognose = berechnePrognose({
    eingabe: basisEingabe({
      weg: 'erbfall',
      uebertragungJahr: 2027,
      heimJahr: 2028,
      erbfallJahr: 2047,
      prognosejahre: 5,
    }),
    kantonModell: { kanton: 'BE', stichtag: '2026-01-01' },
    bundModell: { stichtag: '2026-01-01' },
    engines,
  });

  // Das Todesjahr 2047 liegt nach dem 5-Jahres-Fenster: alle Zeilen sind
  // Bewohner-Zeilen — keine Erbfall-Zeile, keine Endmarkierung.
  assert.equal(prognose.reihe.length, 5);
  for (const zeile of prognose.reihe) {
    assert.notEqual(zeile.heimkosten, null, `${zeile.jahr}: Heimkosten`);
    assert.notEqual(zeile.el, null, `${zeile.jahr}: EL`);
    assert.equal(zeile.ereignis, undefined, `${zeile.jahr}: Erbfall-Zeile`);
    assert.equal(zeile.ende, false, `${zeile.jahr}: Endmarkierung`);
  }
});

// T8.3c — Erbjahr in-window (FR-004): die Erbfall-Zeile landet auf
// erbfall.jahr (2030), nicht auf uebertragung.jahr (2027, Schenkungsjahr).
test('T8.3c: Erbfall-Zeile am Erbjahr — Übertragungsjahr bleibt Schenkungsjahr', () => {
  const { engines } = erstelleStubs();
  const prognose = berechnePrognose({
    eingabe: basisEingabe({
      weg: 'erbfall',
      uebertragungJahr: 2027,
      heimJahr: 2028,
      erbfallJahr: 2030,
      prognosejahre: 5,
    }),
    kantonModell: { kanton: 'BE', stichtag: '2026-01-01' },
    bundModell: { stichtag: '2026-01-01' },
    engines,
  });

  assert.deepEqual(
    prognose.reihe.filter((z) => z.heimkosten).map((z) => z.jahr),
    [2028, 2029],
  );
  const zeile2030 = zeileFuer(prognose, 2030);
  assert.equal(zeile2030.ereignis?.art, 'erbfall');
  assert.ok(
    zeile2030.kennzeichnung.some((k) => k.art === 'erbfall-todesjahr'),
  );
  for (const jahr of [2031, 2032]) {
    assert.ok(
      zeileFuer(prognose, jahr).kennzeichnung.some(
        (k) => k.art === 'erbfall-reihe-beendet',
      ),
    );
  }
});

// (b) Integration mit den echten Engines #4–#7 auf BE-Fixture.
const BE_TAGESTAXE = [
  180.55, 182.7, 196.6, 203.55, 203.55, 203.55, 203.55, 203.55, 203.55,
  203.55, 203.55, 203.55,
];
const OKP = [9.6, 19.2, 28.8, 38.4, 48, 57.6, 67.2, 76.8, 86.4, 96, 105.6, 115.2];

function beIntegrationModell() {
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

function bundIntegrationModell() {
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

function integrationEingabe(extra = {}) {
  return basisEingabe({
    kanton: 'BE',
    weg: 'schenkung',
    uebertragungJahr: 2029,
    gegenleistungChf: 600000,
    heimJahr: 2028,
    prognosejahre: 5,
    ...extra,
  });
}

function erwarteteSummenFuerWeg(eingabe, kantonModell, bundModell, weg) {
  const e = { ...eingabe, weg };
  const transfer = berechneTransfer(e, kantonModell);
  const laufendeKosten = berechneLaufendeKosten({
    eingabe: e,
    kantonModell,
    bundModell,
  });
  const pflegeheim = berechnePflegeheim({ eingabe: e, bundModell });
  const el = berechneEL({ eingabe: e, kantonModell, bundModell });
  const elReiheEffektiv =
    weg === 'erbfall'
      ? el.reihe.filter(
          (zeile) => zeile.jahr < (e.erbfall?.jahr ?? e.uebertragung.jahr),
        )
      : el.reihe;
  const beteiligung = berechneBeteiligung({
    eingabe: e,
    bundModell,
    elVerlauf: { reihe: elReiheEffektiv },
  });
  const einmalig = [
    transfer.erbSchenkungsSteuer,
    transfer.handaenderungssteuer,
    transfer.notariatsgebuehr,
    transfer.grundbuchgebuehr,
  ]
    .filter((objekt) => objekt && Number.isFinite(objekt.wert))
    .reduce((summe, objekt) => summe + objekt.wert, 0);
  const laufendeKumuliert = laufendeKosten.kumuliert.gesamt.wert;
  const elBezug = beteiligung.elBezuege.wert;
  const beteiligungKind =
    beteiligung.rueckerstattung.wert + beteiligung.sozialhilfeRueckgriff.wert;
  const heimJahrWert =
    (pflegeheim.eigenanteil.wert + pflegeheim.hotellerieBetreuung.wert) * 365;
  const anzahlHeimJahre =
    weg === 'erbfall'
      ? Math.max(
          0,
          Math.min(
            e.annahmen.prognosejahre,
            (e.erbfall?.jahr ?? e.uebertragung.jahr) - e.heimEintritt.jahr,
          ),
        )
      : e.annahmen.prognosejahre;
  const hausNetto = Math.max(
    0,
    e.liegenschaft.verkehrswertChf - e.liegenschaft.hypothekChf,
  );
  const endposition =
    beteiligung.nachlass.wert +
    (weg === 'erbfall' ? 0 : hausNetto) -
    einmalig -
    laufendeKumuliert -
    anzahlHeimJahre * heimJahrWert +
    elBezug -
    beteiligung.rueckerstattung.wert -
    beteiligung.sozialhilfeRueckgriff.wert;
  return {
    nachlass: beteiligung.nachlass.wert,
    hausgegenwert: weg === 'erbfall' ? 0 : hausNetto,
    einmaligeSteuernAbgaben: einmalig,
    laufendeKostenKumuliert: laufendeKumuliert,
    heimkostenKumuliert: anzahlHeimJahre * heimJahrWert,
    elBezugKumuliert: elBezug,
    beteiligungKind,
    endposition,
  };
}

function erstelleKnoten(tag) {
  return {
    tagName: tag,
    kinder: [],
    textContent: '',
    className: '',
    title: '',
    scope: '',
    id: '',
    innerHTML: '',
    append(...kinder) {
      this.kinder.push(...kinder);
    },
    replaceChildren() {
      this.kinder = [];
    },
    insertBefore(kind, vorher) {
      const index = this.kinder.indexOf(vorher);
      if (index === -1) this.kinder.push(kind);
      else this.kinder.splice(index, 0, kind);
    },
  };
}

function fakeDokument() {
  return {
    createElement(tag) {
      return erstelleKnoten(tag);
    },
    getElementById() {
      return undefined;
    },
  };
}

function findeKlasse(knoten, klasse) {
  if (knoten.className === klasse) return knoten;
  for (const kind of knoten.kinder ?? []) {
    const treffer = findeKlasse(kind, klasse);
    if (treffer) return treffer;
  }
  return null;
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

function normalisiere(text) {
  return String(text)
    .replace(/[\u2019\u2018'\u00a0\u202f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatiereErwartet(wert) {
  return `${new Intl.NumberFormat('de-CH', { maximumFractionDigits: 0 }).format(rundeChf(wert))} CHF`;
}

function parseVergleichstabelle(behaelter) {
  const tabelle = findeKlasse(behaelter, 'tabelle-vergleich');
  assert.ok(tabelle, 'Vergleichstabelle fehlt');
  const kopf = tabelle.kinder.find((kind) => kind.tagName === 'thead');
  const koerper = tabelle.kinder.find((kind) => kind.tagName === 'tbody');
  const kopfZeile = kopf.kinder[0];
  const spalten = kopfZeile.kinder.map((zelle) => normalisiere(zelle.textContent));
  const zeilen = {};
  for (const zeile of koerper.kinder) {
    const label = normalisiere(zeile.kinder[0].textContent);
    zeilen[label] = zeile.kinder.slice(1).map((zelle) => normalisiere(zelle.textContent));
  }
  return { spalten, zeilen };
}

// T8.7 — Vergleichstabelle Integration (BE-Beispiel), Zeilen FR-015.
test('T8.7: Vergleichstabelle BE — alle Zeilen je Weg identisch mit den Summen der Engines #4–#7', () => {
  const eingabe = integrationEingabe();
  const kantonModell = beIntegrationModell();
  const bundModell = bundIntegrationModell();
  const vergleich = berechneVergleich({
    eingabe,
    kantonModell,
    bundModell,
  });

  const labels = {
    nachlass: 'Nachlass',
    hausgegenwert: 'Hausgegenwert bei lebzeitiger Übertragung',
    einmaligeSteuernAbgaben: 'Einmalige Steuern/Abgaben',
    laufendeKostenKumuliert: 'Laufende Kosten kumuliert',
    heimkostenKumuliert: 'Heimkosten kumuliert',
    elBezugKumuliert: 'EL-Bezug kumuliert',
    beteiligungKind: 'Beteiligung des Kindes',
    endposition: 'Endposition am Prognosezeitraum',
  };

  const erwartet = {
    erbfall: erwarteteSummenFuerWeg(eingabe, kantonModell, bundModell, 'erbfall'),
    schenkung: erwarteteSummenFuerWeg(eingabe, kantonModell, bundModell, 'schenkung'),
    'gemischte-schenkung': erwarteteSummenFuerWeg(
      eingabe,
      kantonModell,
      bundModell,
      'gemischte-schenkung',
    ),
  };

  for (const weg of ['erbfall', 'schenkung', 'gemischte-schenkung']) {
    for (const schluessel of Object.keys(labels)) {
      const ist = vergleich.wege[weg].summen[schluessel].wert;
      assert.ok(
        Math.abs(ist - erwartet[weg][schluessel]) < 1e-6,
        `${weg}.${schluessel}: ${ist} ≠ ${erwartet[weg][schluessel]}`,
      );
    }
  }

  // Handgerechnete Kontrollwerte für das BE-Fixture.
  // Haus netto 600 000 (Verkehrswert 800 000 − Hypothek 200 000), übriges
  // Reinvermögen 10 000: Erbfall-Nachlass enthält das Haus, lebzeitige Wege
  // tragen es als Hausgegenwert.
  assert.equal(erwartet.erbfall.nachlass, 610000);
  assert.equal(erwartet.schenkung.nachlass, 10000);
  assert.equal(erwartet.erbfall.hausgegenwert, 0);
  assert.equal(erwartet.schenkung.hausgegenwert, 600000);
  assert.equal(erwartet.erbfall.laufendeKostenKumuliert, 43300);
  assert.equal(erwartet.erbfall.elBezugKumuliert, 0);
  assert.equal(erwartet.erbfall.einmaligeSteuernAbgaben, 0);
  assert.equal(erwartet.erbfall.endposition, 525995.2);
  assert.equal(erwartet.schenkung.elBezugKumuliert, 152543);
  assert.equal(erwartet.schenkung.endposition, 515719);
  assert.equal(erwartet['gemischte-schenkung'].einmaligeSteuernAbgaben, 10800);
  assert.equal(erwartet['gemischte-schenkung'].endposition, 504919);

  const dokument = fakeDokument();
  const behaelter = dokument.createElement('section');
  rendereErgebnisse(dokument, behaelter, vergleich);
  const { spalten, zeilen } = parseVergleichstabelle(behaelter);
  assert.deepEqual(spalten, [
    'Kennzahl',
    'Erbfall',
    'Schenkung',
    'Gemischte Schenkung',
  ]);

  const wegeReihenfolge = ['erbfall', 'schenkung', 'gemischte-schenkung'];
  for (const [schluessel, label] of Object.entries(labels)) {
    const zelleTexte = zeilen[label];
    assert.ok(zelleTexte, `Tabellenzeile «${label}» fehlt`);
    wegeReihenfolge.forEach((weg, index) => {
      assert.equal(
        zelleTexte[index],
        normalisiere(formatiereErwartet(erwartet[weg][schluessel])),
        `${label} / ${weg}: Tabellenwert weicht ab`,
      );
    });
  }

  // Einklappbarer Berechnungsblock oberhalb der «Quelle und Stichtag»-Ausweise.
  const berechnung = findeKlasse(behaelter, 'berechnungs-ausweis');
  assert.ok(berechnung, 'Berechnungs-Ausweis fehlt im Vergleichsabschnitt');
  const summary = berechnung.kinder.find((kind) => kind.tagName === 'summary');
  assert.equal(
    summary?.textContent,
    'Berechnung der Kennzahlen',
    'Berechnungs-Ausweis trägt die falsche Zusammenfassung',
  );
  const eintraege = berechnung.kinder.find((kind) => kind.tagName === 'ul');
  assert.equal(
    eintraege?.kinder.length,
    Object.keys(labels).length,
    'Berechnungs-Ausweis hat nicht je Kennzahl einen Eintrag',
  );
});

// T8.8 — SVG-Zeitreihe (pure Renderfunktion).
test('T8.8: SVG-Zeitreihe — 3 Kurven, Jahrespunkte, deutsche Beschriftung, keine Bibliothek', () => {
  const vergleich = berechneVergleich({
    eingabe: integrationEingabe(),
    kantonModell: beIntegrationModell(),
    bundModell: bundIntegrationModell(),
  });
  const svg = rendereSvgZeitreihe(vergleich);
  const kurven = svg.match(/<polyline\b/g) ?? [];
  assert.equal(kurven.length, 3, 'genau drei Kurven (je Weg eine)');
  const punkte = svg.match(/<circle\b/g) ?? [];
  assert.equal(punkte.length, 3 * 5, 'Jahrespunkte je Weg und Jahr');
  for (const text of [
    'Erbfall',
    'Schenkung',
    'Gemischte Schenkung',
    'Jahr',
    'CHF',
    'Kumulierte Nettokosten',
  ]) {
    assert.ok(svg.includes(text), `Beschriftung «${text}» fehlt`);
  }
  assert.doesNotMatch(svg, /https?:\/\//i);
  assert.ok(svg.startsWith('<svg'));
  assert.ok(svg.endsWith('</svg>'));
});

// T8.9 — NFR-001 Antwortzeit.
test('T8.9: NFR-001 — alle drei Wege inkl. Jahresprognose in unter 2 Sekunden', () => {
  const eingabe = integrationEingabe();
  const kantonModell = beIntegrationModell();
  const bundModell = bundIntegrationModell();
  const start = performance.now();
  const vergleich = berechneVergleich({
    eingabe,
    kantonModell,
    bundModell,
  });
  const dauer = performance.now() - start;
  assert.equal(vergleich.vergleich.length, 3);
  assert.ok(dauer < 2000, `Dauer ${dauer.toFixed(1)} ms ≥ 2000 ms`);
});

// T8.10 — C-004 im Render: Anzeige ganze Franken, Engines ungerundet.
test('T8.10: C-004 — Tabelle/SVG ganzzahlig gerundet, Engine-Werte ungerundet (keine Rundung in der Rechnung)', () => {
  const eingabe = integrationEingabe({ hotellerie: 100.5 });
  const vergleich = berechneVergleich({
    eingabe,
    kantonModell: beIntegrationModell(),
    bundModell: bundIntegrationModell(),
  });

  const endpositionSchenkung = vergleich.wege.schenkung.summen.endposition.wert;
  assert.ok(
    Math.abs(endpositionSchenkung - 514806.5) < 1e-6,
    `Engine ungerundet erwartet 514806.5, erhalten ${endpositionSchenkung}`,
  );
  assert.notEqual(
    endpositionSchenkung,
    Math.round(endpositionSchenkung),
    'Engine darf nicht runden',
  );

  const dokument = fakeDokument();
  const behaelter = dokument.createElement('section');
  rendereErgebnisse(dokument, behaelter, vergleich);
  const texte = sammleTexte(behaelter).join(' · ');
  assert.doesNotMatch(texte, /\d+[.,]\d+ CHF/, 'Tabelle darf keine Dezimal-CHF zeigen');
  assert.ok(
    normalisiere(texte).includes('514 807 CHF'),
    `Tabellenwert nicht auf ganze Franken gerundet: ${normalisiere(texte)}`,
  );
  assert.doesNotMatch(texte, /\d+[.,]\d+ CHF/);

  const svg = rendereSvgZeitreihe(vergleich);
  const datenWerte = [...svg.matchAll(/data-wert="([^"]+)"/g)].map(
    (treffer) => treffer[1],
  );
  assert.equal(datenWerte.length, 15);
  for (const wert of datenWerte) {
    assert.match(wert, /^-?\d+$/, `SVG-Wert nicht ganzzahlig: ${wert}`);
  }
  const svgTitel = [...svg.matchAll(/<title>([^<]*)<\/title>/g)]
    .map((treffer) => treffer[1])
    .filter((text) => text.includes('CHF'));
  for (const titel of svgTitel) {
    assert.doesNotMatch(titel, /\d+[.,]\d+ CHF/);
  }
});
