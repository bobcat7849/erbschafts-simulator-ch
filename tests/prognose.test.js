// Prognose-Engine und Vergleichsansicht — Ticket #2.8, Testdesign Stage 3
// T8.1–T8.10. Zweistufig: (a) Ereignisfolge mit Engine-Stubs (Reihenfolge,
// Jahresraster, Erbfall-Trunkierung), (b) Integration mit den echten Engines
// #4–#7 auf eingebetteten Fixtures (Design §8).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { berechnePrognose, berechneVergleich } from '../public/src/engines/prognose.js';
import { berechneTransfer } from '../public/src/engines/transfer.js';
import { berechneLaufendeKosten } from '../public/src/engines/laufende-kosten.js';
import { berechnePflegeheim } from '../public/src/engines/pflegeheim.js';
import { rendereAbschnittPflegeheim } from '../public/src/ui/abschnitt-pflegeheim.js';
import { berechneEL } from '../public/src/engines/el.js';
import { berechneBeteiligung } from '../public/src/engines/beteiligung.js';
import { rendereErgebnisse } from '../public/src/ui/ergebnisse.js';
import { rendereAbschnittEl } from '../public/src/ui/abschnitt-el.js';
import { rendereAbschnittBeteiligung } from '../public/src/ui/abschnitt-beteiligung.js';
import { elBeteiligungIdentisch } from '../public/src/main.js';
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
  prognosejahre = 10,
  verkehrswertChf = 800000,
  steuerwertChf = 500000,
  hypothekChf = 200000,
  uebrigesReinvermoegenChf = 10000,
  hotellerie = 100,
  wohnrecht = 'keins',
  kind = {},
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
    erbfall: { jahr: heimJahr + prognosejahre - 1 },
    konstellation: { beziehung: 'direktes-kind', zivilstand: 'verwitwet' },
    finanz: {
      ahvIvRenteChfJahr: 25000,
      pkRenteChfJahr: 20000,
      uebrigesReinvermoegenChf,
    },
    kind: {
      einkommenChfJahr: 0,
      vermoegenChf: 0,
      alter: 50,
      haushalt: 'alleinstehend',
      kinderImHaushalt: 0,
      ...kind,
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
      const heim = eingabe.heimEintritt.jahr;
      const tod = eingabe.erbfall.jahr;
      const u = eingabe.uebertragung.jahr;
      let stand = eingabe.finanz.uebrigesReinvermoegenChf;
      const reihe = [];
      for (let jahr = heim; jahr < tod; jahr += 1) {
        const eigentuemer =
          eingabe.weg === 'erbfall' ? true : jahr < u;
        const anspruch = eigentuemer ? 0 : elBetrag;
        const anfang = stand;
        if (anspruch > 0) stand -= 1000;
        reihe.push({
          jahr,
          hausEigentuemer: eigentuemer,
          hausImVermoegen: eigentuemer,
          elAnspruch: w(anspruch),
          vermoegensstandAnfang: w(anfang),
          vermoegensstandEnde: w(stand),
        });
      }
      const summe = reihe.reduce((s, z) => s + z.elAnspruch.wert, 0);
      return { reihe, kumuliert: w(summe), hinweise: [] };
    },
    berechneBeteiligung({ eingabe, elVerlauf, vermoegensstandChf }) {
      const reihe = elVerlauf.reihe;
      calls.beteiligung.push(reihe.map((z) => z.jahr));
      const summe = reihe.reduce((s, z) => s + z.elAnspruch.wert, 0);
      const hausNetto = Math.max(
        0,
        eingabe.liegenschaft.verkehrswertChf -
          eingabe.liegenschaft.hypothekChf,
      );
      const nachlass =
        (eingabe.weg === 'erbfall' ? hausNetto : 0) +
        (vermoegensstandChf ?? eingabe.finanz.uebrigesReinvermoegenChf);
      return {
        weg: eingabe.weg,
        elBezuege: w(summe),
        elLetzteJahre: w(summe),
        nachlass: w(nachlass),
        rueckerstattung: w(0),
        pflichtteil: w(nachlass / 2),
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

// T8.1 — Schenkung vor Heimeintritt (Übertragung 2027), Reihe 2028–2032,
// Todesjahr-Zeile 2032 (E11).
test('T8.1: Schenkung vor Eintritt — Reihe 2028–2032, 4 EL-Jahre, Todesjahr 2032, Endposition nach D6', () => {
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
  for (const jahr of [2028, 2029, 2030, 2031]) {
    const zeile = zeileFuer(prognose, jahr);
    assert.equal(zeile.hausImVermoegen, false, `${jahr}: kein Haus im Vermögen`);
    assert.ok(zeile.el.wert > 0, `${jahr}: EL > 0`);
    assert.ok(zeile.heimkosten.wert > 0, `${jahr}: Heimkosten ausgewiesen`);
  }
  const zeile2032 = zeileFuer(prognose, 2032);
  assert.equal(zeile2032.heimkosten, null, 'Todesjahr: keine Heimkosten');
  assert.equal(zeile2032.el, null, 'Todesjahr: kein EL');
  assert.equal(zeile2032.ereignis?.art, 'erbfall');
  assert.equal(zeile2032.ereignis.nachlass.wert, 6000);
  assert.equal(prognose.summen.nachlass.wert, 6000);
  assert.equal(prognose.summen.elBezugKumuliert.wert, 4 * 50000);
  assert.equal(prognose.summen.einmaligeSteuernAbgaben.wert, 100);
  assert.equal(prognose.summen.laufendeKostenKumuliert.wert, 5000);

  const hausNetto = 800000 - 200000;
  const erwarteteEndposition =
    prognose.summen.nachlass.wert +
    hausNetto -
    prognose.summen.einmaligeSteuernAbgaben.wert -
    prognose.summen.laufendeKostenKumuliert.wert -
    prognose.summen.beteiligungKind.wert;
  assert.equal(prognose.summen.endposition.wert, erwarteteEndposition);
  assert.equal(prognose.summen.endposition.wert, 600900);
});

// T8.2 — Schenkung nach Heimeintritt (2029), gleiche Basis.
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
  for (const jahr of [2029, 2030, 2031]) {
    const zeile = zeileFuer(nach, jahr);
    assert.equal(zeile.hausImVermoegen, false, `${jahr}: kein Haus mehr`);
    assert.ok(zeile.el.wert > 0, `${jahr}: EL > 0`);
  }
  assert.equal(nach.summen.elBezugKumuliert.wert, 3 * 50000);
  assert.equal(nach.summen.nachlass.wert, 7000);
  assert.equal(nach.summen.endposition.wert, 601900);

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
  assert.equal(vor.summen.endposition.wert, 600900);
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

// T8.3 — Erbfall (E11: Todesjahr 2032 = Heim 2028 + 5 − 1).
test('T8.3: Erbfall — Heimjahre und EL-Verlauf 2028–2031, Zeile 2032 mit ereignis + todesjahr, keine Zeile danach', () => {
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
    [2028, 2029, 2030, 2031],
  );
  assert.deepEqual(calls.beteiligung.at(-1), [2028, 2029, 2030, 2031]);
  assert.deepEqual(
    prognose.reihe.map((zeile) => zeile.jahr),
    [2028, 2029, 2030, 2031, 2032],
  );

  const zeile2032 = zeileFuer(prognose, 2032);
  assert.equal(zeile2032.heimkosten, null);
  assert.equal(zeile2032.el, null);
  assert.equal(zeile2032.ereignis?.art, 'erbfall');
  assert.equal(zeile2032.ereignis.nachlass.wert, 610000);
  assert.equal(zeile2032.ereignis.rueckerstattung.wert, 0);
  assert.ok(
    zeile2032.kennzeichnung.some((k) => k.art === 'todesjahr'),
    'Kennzeichnung todesjahr fehlt',
  );
  assert.equal(
    prognose.reihe.some((zeile) => zeile.jahr > 2032),
    false,
    'keine Zeile nach dem Todesjahr',
  );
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
  // E11: 3-Jahres-Fenster 2028–2030 → 2 EL-Jahre (2028–2029) à 50 000.
  assert.equal(drei.summen.elBezugKumuliert.wert, 100000);
  assert.equal(
    drei.summen.elBezugKumuliert.wert,
    drei.reihe.reduce((s, z) => s + (z.el ? z.el.wert : 0), 0),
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
  // Default 10 Jahre ab 2028 → 9 EL-Jahre (2028–2036) à 50 000.
  assert.equal(zehn.summen.elBezugKumuliert.wert, 450000);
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
      verwandtenunterstuetzung: {
        pauschaleAlleinstehendChfJahr: 120000,
        pauschaleVerheiratetChfJahr: 180000,
        pauschaleProKindChfJahr: 20400,
        freibetragAlleinstehendChf: 250000,
        freibetragVerheiratetChf: 500000,
        freibetragProKindChf: 40000,
        verzehrQuoten: [
          { abAlter: 18, bisAlter: 30, faktor: '1/60' },
          { abAlter: 31, bisAlter: 40, faktor: '1/50' },
          { abAlter: 41, bisAlter: 50, faktor: '1/40' },
          { abAlter: 51, bisAlter: 60, faktor: '1/30' },
          { abAlter: 61, bisAlter: 120, faktor: '1/20' },
        ],
        quelle: 'SKOS-Richtlinien D.4.3 (Testquelle)',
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
  const heimJahrWert =
    (pflegeheim.eigenanteil.wert + pflegeheim.hotellerieBetreuung.wert) * 365;
  // E10: heimkostenChfJahr an die EL-Engine; Stand am Reihenende an Beteiligung.
  // Die tatsächliche Heim-Tagestaxe wird durchgereicht (wie prognose.js).
  const el = berechneEL({
    eingabe: e,
    kantonModell,
    bundModell,
    heimkostenChfJahr: heimJahrWert,
    heimTagestaxeChfTag:
      pflegeheim.eigenanteil.wert + pflegeheim.hotellerieBetreuung.wert,
  });
  const standAmEnde =
    el.reihe.at(-1)?.vermoegensstandEnde?.wert ??
    e.finanz.uebrigesReinvermoegenChf;
  // D5: nach Verwertung zählt nur der verbleibende Liegenschaftswert.
  const liegenschaftswertAmEnde = el.reihe.at(-1)?.liegenschaftswertEnde?.wert;
  const beteiligung = berechneBeteiligung({
    eingabe: e,
    bundModell,
    elVerlauf: el,
    vermoegensstandChf: standAmEnde,
    liegenschaftswertChf: liegenschaftswertAmEnde,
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
    beteiligung.rueckerstattung.wert +
    beteiligung.sozialhilfeRueckgriff.wert +
    (beteiligung.verwandtenunterstuetzung?.wert ?? 0);
  // E11: Bewohner-Reihe endet im Todesjahr → uniform prognosejahre − 1 Heimjahre.
  const anzahlHeimJahre = e.annahmen.prognosejahre - 1;
  const hausNetto = Math.max(
    0,
    e.liegenschaft.verkehrswertChf - e.liegenschaft.hypothekChf,
  );
  // D6/E10: jährliche Vermögensänderung steckt im Nachlass; keine separate
  // Heimkosten-/EL-Position in der Endposition.
  const endposition =
    beteiligung.nachlass.wert +
    (weg === 'erbfall' ? 0 : hausNetto) -
    einmalig -
    laufendeKumuliert -
    beteiligungKind;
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
    nachlass: '1 · Nachlass',
    hausgegenwert: '2 · Hausgegenwert bei lebzeitiger Übertragung',
    einmaligeSteuernAbgaben: '3 · Einmalige Steuern/Abgaben',
    laufendeKostenKumuliert: '4 · Laufende Kosten Liegenschaft',
    heimkostenKumuliert: '5 · Heimkosten kumuliert',
    elBezugKumuliert: '6 · EL-Bezug kumuliert',
    beteiligungKind: '7 · Beteiligung des Kindes',
    endposition: '8 · Endposition am Prognosezeitraum',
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

  // Handgerechnete Kontrollwerte für das BE-Fixture (E10/E11/D5).
  // Haus netto 600 000 (Verkehrswert 800 000 − Hypothek 200 000), übriges
  // Reinvermögen 10 000: der Erbfall verbraucht den flüssigen Stand (2 Jahre),
  // verwertet dann das Haus (D5) und zahlt weiter — Nachlass = Stand 591 820.8
  // ohne Haus (verwertet); lebzeitige Wege tragen es als Hausgegenwert.
  assert.ok(Math.abs(erwartet.erbfall.nachlass - 591820.8) < 1e-6);
  assert.ok(Math.abs(erwartet.schenkung.nachlass - 5455.2) < 1e-6);
  assert.equal(erwartet.erbfall.hausgegenwert, 0);
  assert.equal(erwartet.schenkung.hausgegenwert, 600000);
  assert.equal(erwartet.erbfall.laufendeKostenKumuliert, 43300);
  assert.equal(erwartet.erbfall.elBezugKumuliert, 0);
  assert.equal(erwartet.erbfall.einmaligeSteuernAbgaben, 0);
  assert.ok(Math.abs(erwartet.erbfall.endposition - 548520.8) < 1e-6);
  assert.ok(Math.abs(erwartet.schenkung.elBezugKumuliert - 13634.4) < 1e-6);
  assert.ok(Math.abs(erwartet.schenkung.endposition - 562155.2) < 1e-6);
  assert.equal(erwartet['gemischte-schenkung'].einmaligeSteuernAbgaben, 10800);
  assert.ok(Math.abs(erwartet['gemischte-schenkung'].endposition - 551355.2) < 1e-6);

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

  // Kein einklappbarer Berechnungsblock mehr (Nutzerentscheidung): die
  // Berechnungen stehen in den jeweiligen Abschnitten.
  assert.equal(
    findeKlasse(behaelter, 'berechnungs-ausweis'),
    null,
    'Berechnungs-Ausweis ist entfernt',
  );
});

// T8.17 — Pflegeheim-Abschnitt: Spalte gewählte Stufe + Maximalstufe 12.
test('T8.17: Pflegeheim-Abschnitt — Spalten «Stufe 6 (gewählt)» und «Stufe 12 (maximal)»', () => {
  const eingabe = integrationEingabe();
  const bundModell = bundIntegrationModell();
  const gewaehlt = berechnePflegeheim({ eingabe, bundModell });
  const stufe12 = berechnePflegeheim({
    eingabe: { ...eingabe, annahmen: { ...eingabe.annahmen, pflegestufe: 12 } },
    bundModell,
  });
  const dokument = fakeDokument();
  const behaelter = dokument.createElement('section');
  rendereAbschnittPflegeheim(dokument, behaelter, gewaehlt, {
    pflegeheimMaxStufe: stufe12,
  });
  const section = behaelter.kinder.find(
    (kind) => kind.id === 'ergebnis-pflegeheim',
  );
  const titel = section.kinder.find((kind) => kind.tagName === 'h3');
  assert.equal(titel?.textContent, '5 · Pflegeheimkosten');
  const tabelle = section.kinder.find((kind) => kind.tagName === 'table');
  const kopfTexte = tabelle.kinder
    .find((kind) => kind.tagName === 'thead')
    .kinder[0].kinder.map((zelle) => zelle.textContent);
  assert.deepEqual(kopfTexte, [
    'Position',
    'Stufe 6 (gewählt)',
    'Stufe 12 (maximal)',
    'Zulasten',
    'Quelle',
  ]);
  const okpZeile = tabelle.kinder.find(
    (kind) => kind.tagName === 'tr' && kind.kinder[0].textContent.startsWith('OKP-Beitrag'),
  );
  assert.match(okpZeile.kinder[1].textContent, /57\.60 CHF\/Tag/);
  assert.match(okpZeile.kinder[2].textContent, /115\.20 CHF\/Tag/);
  assert.equal(okpZeile.kinder[3].textContent, 'OKP (Krankenversicherung)');
  // Anerkannte Pflegekosten zuoberst (Faktor 2 × OKP-Beitrag).
  const ersteReihe = tabelle.kinder.find((kind) => kind.tagName === 'tr');
  assert.match(ersteReihe.kinder[0].textContent, /Anerkannte Pflegekosten/);
  assert.match(ersteReihe.kinder[1].textContent, /115\.20 CHF\/Tag/);
  // Eigenanteil und Hotellerie gehen zulasten des Bewohners.
  const eigenanteilZeile = tabelle.kinder.find(
    (kind) => kind.tagName === 'tr' && kind.kinder[0].textContent.startsWith('Eigenanteil'),
  );
  assert.equal(eigenanteilZeile.kinder[3].textContent, 'Bewohner');
  const totalTagZeile = tabelle.kinder.find(
    (kind) => kind.tagName === 'tr' && kind.kinder[0].textContent.startsWith('Total Bewohner pro Tag'),
  );
  assert.equal(totalTagZeile.kinder[3].textContent, 'Bewohner');
  assert.match(totalTagZeile.kinder[1].textContent, /111\.52 CHF\/Tag/);
  assert.match(totalTagZeile.kinder[2].textContent, /123\.00 CHF\/Tag/);
  const totalZeile = tabelle.kinder.find(
    (kind) => kind.tagName === 'tr' && kind.kinder[0].textContent.startsWith('Total pro Jahr'),
  );
  assert.equal(totalZeile.kinder[3].textContent, 'Bewohner');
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
test('T8.10: C-004 — Tabelle ganzzahlig gerundet, Engine-Werte ungerundet (keine Rundung in der Rechnung)', () => {
  const eingabe = integrationEingabe({ hotellerie: 100.5 });
  const vergleich = berechneVergleich({
    eingabe,
    kantonModell: beIntegrationModell(),
    bundModell: bundIntegrationModell(),
  });

  const endpositionSchenkung = vergleich.wege.schenkung.summen.endposition.wert;
  assert.ok(
    Math.abs(endpositionSchenkung - 561972.7) < 1e-6,
    `Engine ungerundet erwartet 561972.7, erhalten ${endpositionSchenkung}`,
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
    normalisiere(texte).includes('561 973 CHF'),
    `Tabellenwert nicht auf ganze Franken gerundet: ${normalisiere(texte)}`,
  );
  assert.doesNotMatch(texte, /\d+[.,]\d+ CHF/);
});

// T8.11 — E10/E11: Erbfall mit 100 000 Startvermögen.
test('T8.11: Erbfall 100 000 — 4 Nicht-EL-Jahre Selbstdefizit 4 544.8 → Stand 81 820.8, Nachlass 681 820.8, Endposition 638 520.8', () => {
  const prognose = berechnePrognose({
    eingabe: integrationEingabe({
      weg: 'erbfall',
      uebrigesReinvermoegenChf: 100000,
    }),
    kantonModell: beIntegrationModell(),
    bundModell: bundIntegrationModell(),
  });

  assert.equal(prognose.el.reihe.length, 4);
  for (const zeile of prognose.el.reihe) {
    assert.equal(zeile.elAnspruch.wert, 0, `${zeile.jahr}: kein EL`);
    assert.ok(Math.abs(zeile.selbstdefizit.wert - 4544.8) < 1e-6);
  }
  assert.ok(
    Math.abs(prognose.el.reihe.at(-1).vermoegensstandEnde.wert - 81820.8) < 1e-6,
  );
  assert.ok(Math.abs(prognose.summen.nachlass.wert - 681820.8) < 1e-6);
  assert.equal(prognose.summen.laufendeKostenKumuliert.wert, 43300);
  assert.ok(Math.abs(prognose.summen.endposition.wert - 638520.8) < 1e-6);
});

// T8.12 — E10/E11: Schenkung 2027 mit 100 000 Startvermögen. Durchreichung
// der tatsächlichen Heim-Tagestaxe (Eigenanteil + Hotellerie 111.52/Tag statt
// Höchstansatz): Renten + Vermögensverzehr decken die Ausgaben — der EL-Bezug
// bleibt 0 in allen Jahren, das Vermögen verzehrt sich bis 63 513.0624.
test('T8.12: Schenkung 2027, 100 000 — EL-Bezug 0, Nachlass 63 513.0624, Endposition 620213.0624', () => {
  const prognose = berechnePrognose({
    eingabe: integrationEingabe({
      weg: 'schenkung',
      uebertragungJahr: 2027,
      uebrigesReinvermoegenChf: 100000,
    }),
    kantonModell: beIntegrationModell(),
    bundModell: bundIntegrationModell(),
  });

  const zeile2028 = zeileFuer(prognose, 2028);
  assert.equal(zeile2028.el.wert, 0);
  for (const jahr of [2029, 2030, 2031]) {
    assert.equal(zeileFuer(prognose, jahr).el.wert, 0, `${jahr}: EL`);
  }
  assert.ok(Math.abs(prognose.summen.elBezugKumuliert.wert - 0) < 1e-6);
  assert.ok(Math.abs(prognose.summen.nachlass.wert - 63513.0624) < 1e-6);

  const zeile2032 = zeileFuer(prognose, 2032);
  assert.equal(zeile2032.ereignis?.art, 'erbfall');
  assert.equal(zeile2032.heimkosten, null);
  assert.equal(zeile2032.el, null);
  assert.ok(zeile2032.laufendeKosten?.wert > 0);
  assert.equal(zeile2032.eigentuemer, 'kind');

  // D6: Endposition = Nachlass + Hausgegenwert − einmalige Steuern − laufende
  // Kosten − Beteiligung des Kindes (EL-Rückerstattung 0 — kein EL-Bezug).
  assert.ok(
    Math.abs(prognose.beteiligung.rueckerstattung.wert - 0) < 1e-6,
  );
  assert.ok(
    Math.abs(prognose.summen.endposition.wert - 620213.0624) < 1e-6,
    `Endposition erwartet 620213.0624, erhalten ${prognose.summen.endposition.wert}`,
  );
});

// T8.13 — E11-Kern: Erbjahr = Ende des Prognosezeitraums in allen Wegen.
test('T8.13: E11 — Tod 2046 in allen Wegen gleich, Bewohner-Reihe endet 2045, Heimkosten-Kumulat gleich', () => {
  const vergleich = berechneVergleich({
    eingabe: integrationEingabe({ heimJahr: 2037, prognosejahre: 10 }),
    kantonModell: beIntegrationModell(),
    bundModell: bundIntegrationModell(),
  });

  for (const weg of ['erbfall', 'schenkung', 'gemischte-schenkung']) {
    const wegErgebnis = vergleich.wege[weg];
    assert.equal(wegErgebnis.todJahr, 2046, `${weg}: todJahr`);
    assert.equal(wegErgebnis.reihe.length, 10);
    assert.equal(wegErgebnis.reihe.at(-1).jahr, 2046);
    assert.equal(
      wegErgebnis.reihe.some((zeile) => zeile.jahr > 2046),
      false,
      `${weg}: keine Zeile nach todJahr`,
    );
    const heimZeilen = wegErgebnis.reihe.filter((zeile) => zeile.heimkosten);
    assert.equal(heimZeilen.at(-1).jahr, 2045, `${weg}: Bewohner-Reihe endet 2045`);
    assert.equal(heimZeilen.length, 9);
    const todesZeile = zeileFuer(wegErgebnis, 2046);
    assert.equal(
      todesZeile.ereignis.nachlass.wert,
      wegErgebnis.beteiligung.nachlass.wert,
      `${weg}: ereignis.nachlass`,
    );
  }

  // 5-Jahres-Fixture: Heimkosten-Kumulat im Erbfall- und Schenkungsweg gleich.
  const vergleichKurz = berechneVergleich({
    eingabe: integrationEingabe({ heimJahr: 2037, prognosejahre: 5 }),
    kantonModell: beIntegrationModell(),
    bundModell: bundIntegrationModell(),
  });
  assert.equal(
    vergleichKurz.wege.erbfall.summen.heimkostenKumuliert.wert,
    vergleichKurz.wege.schenkung.summen.heimkostenKumuliert.wert,
  );
  assert.ok(
    Math.abs(vergleichKurz.wege.erbfall.summen.heimkostenKumuliert.wert - 162819.2) <
      1e-6,
  );
});

// T8.14 — Randfall prognosejahre = 1 (design.md §5): nur die Todesjahr-Zeile,
// kein Heimjahr, Nachlass = unverbrauchter Startstand.
test('T8.14: Randfall prognosejahre 1 — nur Todesjahr-Zeile, Nachlass = Startstand', () => {
  const vergleich = berechneVergleich({
    eingabe: integrationEingabe({ heimJahr: 2028, prognosejahre: 1 }),
    kantonModell: beIntegrationModell(),
    bundModell: bundIntegrationModell(),
  });
  for (const weg of ['erbfall', 'schenkung', 'gemischte-schenkung']) {
    const wegErgebnis = vergleich.wege[weg];
    assert.equal(wegErgebnis.todJahr, 2028, `${weg}: todJahr`);
    assert.equal(wegErgebnis.reihe.length, 1, `${weg}: nur Todesjahr-Zeile`);
    const zeile = wegErgebnis.reihe[0];
    assert.equal(zeile.jahr, 2028);
    assert.equal(zeile.heimkosten, null, `${weg}: kein Heimjahr`);
    assert.equal(zeile.el, null, `${weg}: kein EL-Jahr`);
    assert.ok(
      zeile.kennzeichnung.some((k) => k.art === 'todesjahr'),
      `${weg}: Todesjahr-Kennzeichnung`,
    );
    assert.ok(zeile.ereignis, `${weg}: ereignis im Todesjahr`);
    assert.ok(
      Math.abs(
        zeile.ereignis.nachlass.wert -
          (weg === 'erbfall' ? 800000 - 200000 + 10000 : 10000),
      ) < 1e-6,
      `${weg}: Nachlass = unverbrauchter Startstand`,
    );
    assert.equal(wegErgebnis.el.reihe.length, 0, `${weg}: keine EL-Zeile`);
  }
});

// T8.15 — EL/Beteiligung-Gruppierung: Schenkung und gemischte Schenkung
// teilen sich die Tabellen (identische Anzeige), Erbfall nicht.
test('T8.15: EL/Beteiligung-Anzeige — lebzeitige Wege identisch, Erbfall unterscheidet sich', () => {
  const vergleich = berechneVergleich({
    eingabe: integrationEingabe(),
    kantonModell: beIntegrationModell(),
    bundModell: bundIntegrationModell(),
  });
  assert.equal(
    elBeteiligungIdentisch(
      vergleich.wege.schenkung,
      vergleich.wege['gemischte-schenkung'],
    ),
    true,
    'Schenkung und gemischte Schenkung müssen eine gemeinsame Tabelle teilen',
  );
  assert.equal(
    elBeteiligungIdentisch(vergleich.wege.erbfall, vergleich.wege.schenkung),
    false,
    'Erbfall (Haus im Vermögensstand) darf die lebzeitige Tabelle nicht teilen',
  );
});

// T8.16 — EL-Einzeltabelle mit Weg-Spalten: Zeile je Jahr, weg-abhängige
// Kennzahlen als Spalten je Weg-Gruppe, weg-gleiche Kennzahlen gemeinsam.
test('T8.16: EL-Tabelle — Zeile je Jahr, Kennzahlen je Weg-Gruppe als Spalten', () => {
  const vergleich = berechneVergleich({
    eingabe: integrationEingabe(),
    kantonModell: beIntegrationModell(),
    bundModell: bundIntegrationModell(),
  });
  const elGruppen = [
    { wege: ['erbfall'], el: vergleich.wege.erbfall.el },
    {
      wege: ['schenkung', 'gemischte-schenkung'],
      el: vergleich.wege.schenkung.el,
    },
  ];
  const dokument = fakeDokument();
  const behaelter = dokument.createElement('section');
  rendereAbschnittEl(dokument, behaelter, elGruppen, { pflegestufe: 8 });

  const section = behaelter.kinder.find((kind) => kind.id === 'ergebnis-el');
  assert.ok(section, 'EL-Abschnitt fehlt');
  const titel = section.kinder.find((kind) => kind.tagName === 'h3');
  assert.equal(
    titel?.textContent,
    '6 · Ergänzungsleistungen und Verwandtenunterstützung je Jahr',
  );
  const tabelle = section.kinder.find((kind) => kind.tagName === 'table');
  const kopf = tabelle.kinder.find((kind) => kind.tagName === 'thead');
  const koerper = tabelle.kinder.find((kind) => kind.tagName === 'tbody');
  const kopfTexte = kopf.kinder[0].kinder.map((zelle) => zelle.textContent);
  assert.deepEqual(
    kopfTexte,
    [
      'Jahr',
      'Tagestaxe (Pflegestufe 8)',
      'Auslagen',
      'KVG-Prämie',
      'Ausgaben total',
      'Renten',
      'Vermögensverzehr',
      'Vermögensstand Elternteil (Jahresanfang/-ende) — Erbfall',
      'Vermögen EL (Elternteil) — Erbfall',
      'EL-Anspruch — Erbfall',
      'Selbstdefizit — Erbfall',
      'Verwandtenunterstützung — Erbfall',
      'Sozialhilfe — Erbfall',
      'Vermögensstand Elternteil (Jahresanfang/-ende) — Schenkung, Gemischte Schenkung',
      'Vermögen EL (Elternteil) — Schenkung, Gemischte Schenkung',
      'EL-Anspruch — Schenkung, Gemischte Schenkung',
      'Selbstdefizit — Schenkung, Gemischte Schenkung',
      'Verwandtenunterstützung — Schenkung, Gemischte Schenkung',
      'Sozialhilfe — Schenkung, Gemischte Schenkung',
    ],
    `Spaltenplan: ${JSON.stringify(kopfTexte)}`,
  );

  // Weg-abhängige Kennzahlen: Spalte je Weg-Gruppe.
  for (const metrik of [
    'Vermögensstand Elternteil (Jahresanfang/-ende)',
    'Vermögen EL (Elternteil)',
    'EL-Anspruch',
    'Selbstdefizit',
    'Verwandtenunterstützung',
    'Sozialhilfe',
  ]) {
    assert.ok(
      kopfTexte.includes(`${metrik} — Erbfall`),
      `Spalte «${metrik} — Erbfall» fehlt`,
    );
    assert.ok(
      kopfTexte.includes(`${metrik} — Schenkung, Gemischte Schenkung`),
      `Spalte «${metrik} — Schenkung, Gemischte Schenkung» fehlt`,
    );
  }
  // Weg-gleiche Kennzahlen: eine gemeinsame Spalte (im 10 000-Fixture
  // verzehrt kein Weg — der Verzehr ist weg-gleich 0).
  for (const metrik of [
    'Tagestaxe (Pflegestufe 8)',
    'Ausgaben total',
    'Renten',
    'Vermögensverzehr',
  ]) {
    assert.equal(
      kopfTexte.filter((text) => text === metrik).length,
      1,
      `«${metrik}» als gemeinsame Spalte`,
    );
    assert.equal(
      kopfTexte.some((text) => text.startsWith(`${metrik} —`)),
      false,
      `«${metrik}» darf keine Weg-Spalten haben`,
    );
  }

  // Eine Zeile je Jahr (keine Weg-Zeilen mehr): Reihenlänge = Jahre.
  const jahreAnzahl = elGruppen[0].el.reihe.length;
  assert.equal(koerper.kinder.length, jahreAnzahl);
  const jahrSpalte = koerper.kinder.map((zeile) => zeile.kinder[0].textContent);
  assert.deepEqual(jahrSpalte, ['2028', '2029', '2030', '2031']);

  // Nutzerwunsch: unter der Tabelle steht eine Vermögens-Berechnungs-Tabelle
  // (Position × Weg-Gruppe mit Quelle-Spalte); Kumuliert-Zeile und Hinweise
  // bleiben weg.
  assert.equal(
    section.kinder.some((kind) => kind.tagName === 'p' || kind.tagName === 'ul'),
    false,
    'keine Absätze oder Listen im EL-Abschnitt',
  );
  const vermoegenTabelle = section.kinder.find(
    (kind) => kind.tagName === 'table' && kind.className === 'tabelle-vermoegen',
  );
  assert.ok(vermoegenTabelle, 'Vermögens-Berechnungs-Tabelle fehlt');
  const vermoegenTitel = section.kinder.find((kind) => kind.tagName === 'h4');
  assert.equal(vermoegenTitel?.textContent, 'Vermögensberechnung bei Heimeintritt');
  const vermoegenKopfTexte = vermoegenTabelle.kinder
    .find((kind) => kind.tagName === 'thead')
    .kinder[0].kinder.map((zelle) => zelle.textContent);
  assert.deepEqual(vermoegenKopfTexte, [
    'Position',
    'Erbfall',
    'Schenkung, Gemischte Schenkung',
    'Berechnung',
    'Gelebte Praxis',
    'Quelle',
  ]);
  const vermoegenZeilen = vermoegenTabelle.kinder.filter(
    (kind) => kind.tagName === 'tr',
  );
  assert.match(
    vermoegenZeilen
      .find((zeile) => zeile.kinder[0].textContent === 'Liegenschaft netto')
      .kinder[1].textContent,
    /600/,
  );
  // Zeilen «Vermögensschwelle» und «Vergleich mit der Schwelle» bewusst
  // entfernt (Nutzerentscheidung).
  for (const label of ['Vermögensschwelle', 'Vergleich mit der Schwelle']) {
    assert.equal(
      vermoegenZeilen.find((zeile) => zeile.kinder[0].textContent === label),
      undefined,
    );
  }
});

// T8.16b — Nutzerentscheidung: die weg-abhängigen Kennzahlen (Vermögensstand,
// Vermögen, EL-Anspruch, Selbstdefizit) zeigen immer Weg-Spalten, auch wenn
// die Werte je Weg-Gruppe identisch sind (100 000-Fixture: kein EL-Bezug).
test('T8.16b: EL-Tabelle — Weg-Spalten auch bei identischen Werten', () => {
  const vergleich = berechneVergleich({
    eingabe: integrationEingabe({ uebrigesReinvermoegenChf: 100000 }),
    kantonModell: beIntegrationModell(),
    bundModell: bundIntegrationModell(),
  });
  const elGruppen = [
    { wege: ['erbfall'], el: vergleich.wege.erbfall.el },
    {
      wege: ['schenkung', 'gemischte-schenkung'],
      el: vergleich.wege.schenkung.el,
    },
  ];
  const dokument = fakeDokument();
  const behaelter = dokument.createElement('section');
  rendereAbschnittEl(dokument, behaelter, elGruppen, {});

  const section = behaelter.kinder.find((kind) => kind.id === 'ergebnis-el');
  const tabelle = section.kinder.find((kind) => kind.tagName === 'table');
  const kopf = tabelle.kinder.find((kind) => kind.tagName === 'thead');
  const kopfTexte = kopf.kinder[0].kinder.map((zelle) => zelle.textContent);
  for (const metrik of [
    'Vermögensstand Elternteil (Jahresanfang/-ende)',
    'Vermögen EL (Elternteil)',
    'EL-Anspruch',
    'Selbstdefizit',
    'Verwandtenunterstützung',
    'Sozialhilfe',
  ]) {
    for (const gruppe of ['Erbfall', 'Schenkung, Gemischte Schenkung']) {
      assert.ok(
        kopfTexte.includes(`${metrik} — ${gruppe}`),
        `Spalte «${metrik} — ${gruppe}» fehlt: ${JSON.stringify(kopfTexte)}`,
      );
    }
    assert.equal(
      kopfTexte.filter((text) => text === metrik).length,
      0,
      `«${metrik}» darf keine gemeinsame Spalte mehr haben`,
    );
  }
});

// T8.16c — Vermögens-Berechnungstabelle: Schenkungs-Anrechnung als eigene
// Position mit Quelle-Spalte (Nutzerwunsch).
test('T8.16c: EL-Abschnitt — Vermögens-Berechnung mit Schenkungs-Anrechnung und Quelle', async () => {
  const vergleich = berechneVergleich({
    eingabe: integrationEingabe({
      uebertragungJahr: 2027,
      gegenleistungChf: 0,
    }),
    kantonModell: beIntegrationModell(),
    bundModell: bundIntegrationModell(),
  });
  const elGruppen = [
    { wege: ['erbfall'], el: vergleich.wege.erbfall.el },
    {
      wege: ['schenkung', 'gemischte-schenkung'],
      el: vergleich.wege.schenkung.el,
    },
  ];
  const dokument = fakeDokument();
  const behaelter = dokument.createElement('section');
  rendereAbschnittEl(dokument, behaelter, elGruppen, {});

  const section = behaelter.kinder.find((kind) => kind.id === 'ergebnis-el');
  const vermoegenTabelle = section.kinder.find(
    (kind) => kind.tagName === 'table' && kind.className === 'tabelle-vermoegen',
  );
  assert.ok(vermoegenTabelle, 'Vermögens-Berechnungs-Tabelle fehlt');
  const zeilen = vermoegenTabelle.kinder.filter(
    (kind) => kind.tagName === 'tr',
  );
  const zeileVon = (label) =>
    zeilen.find((zeile) => zeile.kinder[0].textContent === label);

  // Schenkungs-Anrechnung nur für die lebzeitige Gruppe (600 000 netto),
  // Erbfall '—'; Berechnungs-Spalte zeigt die Formel, Praxis-Spalte die
  // Vollzugspraxis, Quelle-Spalte die Normen.
  const anrechnungsZeile = zeileVon('Schenkungs-Anrechnung');
  assert.equal(anrechnungsZeile.kinder[1].textContent, '—');
  assert.match(anrechnungsZeile.kinder[2].textContent, /600/);
  assert.match(anrechnungsZeile.kinder[3].textContent, /Verkehrswert /);
  assert.match(anrechnungsZeile.kinder[3].textContent, /Gegenleistung/);
  assert.match(anrechnungsZeile.kinder[3].textContent, /10 000/);
  assert.match(anrechnungsZeile.kinder[4].textContent, /Rettungsschenkung/);
  assert.match(
    anrechnungsZeile.kinder[0].title,
    /als hätte der Elternteil es noch/,
  );

  // Wohnrecht-Kapitalwert ist kein Baustein mehr (Vollzugspraxis: nicht
  // angerechnet) — keine Zeile dazu.
  assert.equal(zeileVon('Wohnrecht-Kapitalwert (Modellannahme)'), undefined);

  // Summe steht als eigene Position; jede Quelle referenziert nur Einträge der
  // Quellen-Seite, mit Quelltext und Vollzug im Tooltip.
  const quellenHtml = await readFile(
    new URL('../public/quellen.html', import.meta.url),
    'utf8',
  );
  const quellenEintraege = new Map(
    [
      ...quellenHtml.matchAll(
        /<tr><th scope="row">([^<]+)<\/th><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><\/tr>/g,
      ),
    ].map((treffer) => [
      treffer[1],
      { quelltext: treffer[2], vollzug: treffer[3] },
    ]),
  );
  for (const zeile of zeilen) {
    const quelleZelle = zeile.kinder.at(-1);
    for (const referenz of quelleZelle.textContent
      .split(';')
      .map((teil) => teil.trim())) {
      const eintrag = quellenEintraege.get(referenz);
      assert.ok(
        eintrag,
        `Quelle «${referenz}» steht nicht auf der Quellen-Seite`,
      );
      assert.ok(
        quelleZelle.title?.includes(eintrag.quelltext),
        `Tooltip zu ${referenz} ohne Quelltext`,
      );
      assert.ok(
        quelleZelle.title?.includes(eintrag.vollzug),
        `Tooltip zu ${referenz} ohne Vollzug`,
      );
    }
  }
  assert.equal(zeileVon('Vergleich mit der Schwelle'), undefined);
});

// T8.18 — Verwandtenunterstützung und Sozialhilfe in der EL-Tabelle je Jahr
// und Verwandtenunterstützung als Summe in der Beteiligung des Kindes (E12):
// subsidiär nur bei Bedarf des Elternteils (Vermögen 0 und Selbstdefizit > 0),
// gedeckelt auf das Restdefizit; den Rest trägt die Sozialhilfe (Annahme);
// der Vermögensstand Elternteil bleibt >= 0; das verschenkte Haus zählt ab
// Übertragung zum Vermögen des Kindes.
test('T8.18: Verwandtenunterstützung je Jahr nur bei Bedarf (Vermögen des Elternteils 0, Selbstdefizit > 0), Sozialhilfe = Restbedarf − Verwandtenunterstützung, Vermögensstand >= 0, Summe bei Beteiligung des Kindes', () => {
  const eingabe = integrationEingabe({
    gegenleistungChf: 0,
    uebertragungJahr: 2029,
    kind: {
      einkommenChfJahr: 150000,
      vermoegenChf: 300000,
      alter: 50,
      haushalt: 'alleinstehend',
      kinderImHaushalt: 0,
    },
  });
  const vergleich = berechneVergleich({
    eingabe,
    kantonModell: beIntegrationModell(),
    bundModell: bundIntegrationModell(),
  });

  // EL-Jahre 2028–2031. Erbfall: Elternteil hat Vermögen (Liegenschaft bzw.
  // Verwertungserlös) → kein Bedarf, Verwandtenunterstützung 0. Schenkung:
  // Übertragung 2029; 2028 zählt das Haus noch nicht, ab 2029 gehört es dem
  // Kind (netto 600 000). Bedarf entsteht erst, wenn der Vermögensstand 0 ist
  // und ein Selbstdefizit (4 544.8) anfällt: 2030 ungedeckter Teil 3 634.4,
  // 2031 4 544.8 (SKOS-Beitrag 23 125 bzw. 15 625 wird nicht erreicht).
  const erbfallReihe = vergleich.wege.erbfall.el.reihe;
  const schenkungReihe = vergleich.wege.schenkung.el.reihe;
  [
    [schenkungReihe, [0, 0, 3634.4, 4544.8]],
    [erbfallReihe, [0, 0, 0, 0]],
  ].forEach(([reihe, erwartet]) => {
    reihe.forEach((zeile, index) => {
      assert.ok(
        Math.abs(zeile.verwandtenunterstuetzung.wert - erwartet[index]) < 1e-6,
        `${zeile.jahr}: ${zeile.verwandtenunterstuetzung.wert} ≠ ${erwartet[index]}`,
      );
    });
  });
  assert.equal(
    vergleich.wege.erbfall.beteiligung.verwandtenunterstuetzung.wert,
    0,
  );
  assert.ok(
    Math.abs(
      vergleich.wege.schenkung.beteiligung.verwandtenunterstuetzung.wert -
        8179.2,
    ) < 1e-6,
  );

  // Annahme Floor 0: der Vermögensstand Elternteil bleibt >= 0; der
  // ungedeckte Teil des Selbstdefizits steht als Restdefizit bereit.
  for (const reihe of [erbfallReihe, schenkungReihe]) {
    for (const zeile of reihe) {
      assert.ok(
        zeile.vermoegensstandEnde.wert >= 0,
        `${zeile.jahr}: Vermögensstand < 0`,
      );
      assert.ok(zeile.restdefizit.wert >= 0, `${zeile.jahr}: Restdefizit < 0`);
      assert.equal(
        zeile.sozialhilfe.wert,
        0,
        `${zeile.jahr}: SKOS-Beitrag deckt den Bedarf`,
      );
      assert.ok(zeile.sozialhilfe.stand);
    }
  }
  assert.ok(Math.abs(schenkungReihe[2].restdefizit.wert - 3634.4) < 1e-6);
  assert.equal(schenkungReihe[2].vermoegensstandEnde.wert, 0);
  assert.ok(Math.abs(schenkungReihe[3].restdefizit.wert - 4544.8) < 1e-6);
  assert.equal(schenkungReihe[3].vermoegensstandEnde.wert, 0);

  // Summe bei Beteiligung des Kindes: EL-Rückerstattung + Sozialhilfe-
  // Rückgriff + Verwandtenunterstützung.
  for (const weg of ['erbfall', 'schenkung']) {
    const b = vergleich.wege[weg].beteiligung;
    assert.equal(
      vergleich.wege[weg].summen.beteiligungKind.wert,
      b.rueckerstattung.wert +
        b.sozialhilfeRueckgriff.wert +
        b.verwandtenunterstuetzung.wert,
      `${weg}: Beteiligung des Kindes enthält die Verwandtenunterstützung`,
    );
  }

  // EL-Tabelle: Spalte «Verwandtenunterstützung» je Weg-Gruppe mit den
  // Jahreswerten.
  const gruppen = [
    { wege: ['erbfall'], el: vergleich.wege.erbfall.el },
    { wege: ['schenkung', 'gemischte-schenkung'], el: vergleich.wege.schenkung.el },
  ];
  const dokument = fakeDokument();
  const behaelter = dokument.createElement('section');
  rendereAbschnittEl(dokument, behaelter, gruppen, { pflegestufe: 8 });
  const section = behaelter.kinder.find((kind) => kind.id === 'ergebnis-el');
  const tabelle = section.kinder.find(
    (kind) => kind.tagName === 'table' && kind.className === 'tabelle-el',
  );
  const kopfTexte = tabelle.kinder
    .find((kind) => kind.tagName === 'thead')
    .kinder[0].kinder.map((zelle) => zelle.textContent);
  const spalteErbfall = kopfTexte.indexOf('Verwandtenunterstützung — Erbfall');
  const spalteSchenkung = kopfTexte.indexOf(
    'Verwandtenunterstützung — Schenkung, Gemischte Schenkung',
  );
  assert.ok(spalteErbfall > 0 && spalteSchenkung > 0, 'Spalten fehlen');
  const koerper = tabelle.kinder.find((kind) => kind.tagName === 'tbody');
  const zeileFuerJahr = (jahr) =>
    koerper.kinder.find((zeile) => zeile.kinder[0].textContent === String(jahr));
  for (const jahr of [2028, 2029]) {
    assert.equal(
      normalisiere(zeileFuerJahr(jahr).kinder[spalteErbfall].textContent),
      '0 CHF',
    );
    assert.equal(
      normalisiere(zeileFuerJahr(jahr).kinder[spalteSchenkung].textContent),
      '0 CHF',
    );
  }
  assert.equal(
    normalisiere(zeileFuerJahr(2030).kinder[spalteErbfall].textContent),
    '0 CHF',
  );
  assert.equal(
    normalisiere(zeileFuerJahr(2030).kinder[spalteSchenkung].textContent),
    '3 634 CHF',
  );
  assert.equal(
    normalisiere(zeileFuerJahr(2031).kinder[spalteErbfall].textContent),
    '0 CHF',
  );
  assert.equal(
    normalisiere(zeileFuerJahr(2031).kinder[spalteSchenkung].textContent),
    '4 545 CHF',
  );

  // Spalte «Sozialhilfe» je Weg-Gruppe (hier 0, weil der SKOS-Beitrag den
  // Bedarf deckt).
  const spalteSozialhilfeErbfall = kopfTexte.indexOf('Sozialhilfe — Erbfall');
  const spalteSozialhilfeSchenkung = kopfTexte.indexOf(
    'Sozialhilfe — Schenkung, Gemischte Schenkung',
  );
  assert.ok(
    spalteSozialhilfeErbfall > 0 && spalteSozialhilfeSchenkung > 0,
    'Sozialhilfe-Spalten fehlen',
  );
  for (const jahr of [2028, 2029, 2030, 2031]) {
    assert.equal(
      normalisiere(
        zeileFuerJahr(jahr).kinder[spalteSozialhilfeErbfall].textContent,
      ),
      '0 CHF',
    );
    assert.equal(
      normalisiere(
        zeileFuerJahr(jahr).kinder[spalteSozialhilfeSchenkung].textContent,
      ),
      '0 CHF',
    );
  }

  // Ohne Leistungsfähigkeit des Kindes (Einkommen 0): Verwandtenunterstützung
  // 0, die Sozialhilfe trägt das Restdefizit (2030 3 634.4, 2031 4 544.8);
  // im Übergangsjahr 2030 wird zuerst das Restvermögen von 910.4 verbraucht.
  const ohneKind = berechneVergleich({
    eingabe: integrationEingabe({
      gegenleistungChf: 0,
      uebertragungJahr: 2029,
      kind: {
        einkommenChfJahr: 0,
        vermoegenChf: 0,
        alter: 50,
        haushalt: 'alleinstehend',
        kinderImHaushalt: 0,
      },
    }),
    kantonModell: beIntegrationModell(),
    bundModell: bundIntegrationModell(),
  });
  const schenkungOhne = ohneKind.wege.schenkung.el.reihe;
  schenkungOhne.forEach((zeile, index) => {
    const erwartet = [0, 0, 3634.4, 4544.8][index];
    assert.equal(zeile.verwandtenunterstuetzung.wert, 0);
    assert.ok(
      Math.abs(zeile.sozialhilfe.wert - erwartet) < 1e-6,
      `${zeile.jahr}: Sozialhilfe ${zeile.sozialhilfe.wert} ≠ ${erwartet}`,
    );
  });
  assert.ok(
    Math.abs(
      schenkungOhne[2].sozialhilfe.vermoegensverbrauchChfJahr - 910.4,
    ) < 1e-6,
  );
  assert.equal(schenkungOhne[3].vermoegensstandEnde.wert, 0);

  // Beteiligungstabelle: Position «Verwandtenunterstützung (Summe)».
  const dokument2 = fakeDokument();
  const behaelter2 = dokument2.createElement('section');
  rendereAbschnittBeteiligung(dokument2, behaelter2, [
    { wege: ['erbfall'], beteiligung: vergleich.wege.erbfall.beteiligung },
    {
      wege: ['schenkung', 'gemischte-schenkung'],
      beteiligung: vergleich.wege.schenkung.beteiligung,
    },
  ]);
  const beteiligungSection = behaelter2.kinder.find(
    (kind) => kind.id === 'ergebnis-beteiligung',
  );
  const beteiligungTabelle = beteiligungSection.kinder.find(
    (kind) => kind.tagName === 'table',
  );
  const summenZeile = beteiligungTabelle.kinder.find(
    (kind) =>
      kind.tagName === 'tr' &&
      kind.kinder[0].textContent === 'Verwandtenunterstützung (Summe)',
  );
  assert.ok(summenZeile, 'Position Verwandtenunterstützung (Summe) fehlt');
  assert.equal(normalisiere(summenZeile.kinder[1].textContent), '0 CHF');
  assert.equal(normalisiere(summenZeile.kinder[2].textContent), '8 179 CHF');
});
