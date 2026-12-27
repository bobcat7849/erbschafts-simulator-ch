// Laufende-Kosten-Engine: Jahreskosten je Eigentümer, Eigentümerwechsel,
// Wohnrecht (E3) und Strukturbruch Eigenmietwert (C-002) — Ticket #2.5,
// Testdesign Stage 3 T5.1–T5.7. Fixture-Modelle stehen in dieser Testdatei
// (Design §8), nicht in public/data/.
//
// Fixture-Basis: Verkehrswert 800 000, Steuerwert 500 000, Hypothek 200 000.
// BE Liegenschaftssteuer 1.0 ‰ des Verkehrswerts → 800/Jahr;
// VSt-Grenzsatz 3.0 ‰ auf Steuerwert − Hypothek (300 000) → 900/Jahr;
// Eigenmietwert 3.0 % des Verkehrswerts = 24 000 × 20 % → 4 800/Jahr;
// Unterhalts-/Versicherungspauschale 6 000/Jahr.

import test from 'node:test';
import assert from 'node:assert/strict';

import { berechneLaufendeKosten } from '../public/src/engines/laufende-kosten.js';
import { rendereAbschnittLaufendeKosten } from '../public/src/ui/abschnitt-laufende-kosten.js';

function beFixture() {
  return {
    kanton: 'BE',
    name: 'Bern',
    modellVersion: '2026-12-16',
    stichtag: '2026-01-01',
    parameter: {
      liegenschaftssteuer: {
        status: 'fakultativ-gemeinde',
        maxPromille: 1.5,
        annahmePromille: 1.0,
        basis: 'verkehrswert',
        annahme: true,
        offen: false,
        quelle: 'Testquelle Liegenschaftssteuer BE (Modellannahme)',
        stand: '2026-12-16',
      },
      vermoegenssteuerGrenzsatz: {
        promille: 3.0,
        basis: 'steuerwert-minus-hypothek',
        annahme: true,
        offen: false,
        quelle: 'Testquelle Vermögenssteuer-Grenzsatz BE (Modellannahme)',
        stand: '2026-12-16',
      },
    },
  };
}

function zhFixture() {
  return {
    kanton: 'ZH',
    name: 'Zürich',
    modellVersion: '2026-12-16',
    stichtag: '2026-01-01',
    parameter: {
      liegenschaftssteuer: {
        status: 'keine',
        quelle: 'Testquelle Liegenschaftssteuer ZH (keine)',
        stand: '2026-12-16',
      },
      vermoegenssteuerGrenzsatz: {
        promille: 2.0,
        basis: 'steuerwert-minus-hypothek',
        annahme: true,
        offen: false,
        quelle: 'Testquelle Vermögenssteuer-Grenzsatz ZH (Modellannahme)',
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
        offen: false,
        quelle: 'Testquelle Eigenmietwert-Prozentsatz (Modellannahme)',
        stand: '2026-12-16',
      },
      unterhaltsVersicherungsPauschale: {
        chfJahr: 6000,
        annahme: true,
        offen: false,
        quelle: 'Testquelle Unterhalts-/Versicherungspauschale (Modellannahme)',
        stand: '2026-12-16',
      },
    },
  };
}

function eingabe({
  kanton = 'BE',
  weg = 'schenkung',
  wohnrecht = 'keins',
  uebertragungJahr = 2027,
  heimJahr = 2028,
  prognosejahre = 5,
} = {}) {
  return {
    kanton,
    liegenschaft: {
      verkehrswertChf: 800000,
      steuerwertChf: 500000,
      hypothekChf: 200000,
    },
    weg,
    uebertragung: { jahr: uebertragungJahr, gegenleistungChf: 0 },
    heimEintritt: { jahr: heimJahr },
    erbfall: { jahr: heimJahr + prognosejahre - 1 },
    konstellation: { beziehung: 'direktes-kind', zivilstand: 'verwitwet' },
    finanz: {
      ahvIvRenteChfJahr: 25000,
      pkRenteChfJahr: 20000,
      uebrigesReinvermoegenChf: 10000,
    },
    nutzung: { form: 'selbstbewohnt', wohnrecht },
    annahmen: {
      pflegestufe: 6,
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

// T5.1 — Eigentümerwechsel am Übertragungsjahr (ohne Wohnrecht).
test('T5.1: BE Eigentümerwechsel am Übertragungsjahr — 2028 = 12 500, kumuliert Kind = 43 300', () => {
  const ergebnis = berechneLaufendeKosten({
    eingabe: eingabe({ kanton: 'BE', wohnrecht: 'keins' }),
    kantonModell: beFixture(),
    bundModell: bundFixture(),
  });

  assert.deepEqual(
    ergebnis.reihe.map((zeile) => zeile.jahr),
    [2028, 2029, 2030, 2031, 2032],
  );
  for (const zeile of ergebnis.reihe) {
    assert.equal(zeile.eigentuemer, 'kind');
  }

  const zeile2028 = zeileFuer(ergebnis, 2028);
  assert.equal(zeile2028.liegenschaftssteuer.wert, 800);
  assert.equal(zeile2028.vermoegenssteuerEffekt.wert, 900);
  assert.equal(zeile2028.unterhaltsVersicherung.wert, 6000);
  assert.equal(zeile2028.eigenmietwertEffekt.wert, 4800);
  assert.equal(zeile2028.gesamt.wert, 12500);

  for (const jahr of [2029, 2030, 2031, 2032]) {
    assert.equal(zeileFuer(ergebnis, jahr).gesamt.wert, 7700, `${jahr}: 800 + 900 + 6 000`);
  }
  assert.equal(ergebnis.kumuliert.kind.wert, 12500 + 4 * 7700);
  assert.equal(ergebnis.kumuliert.kind.wert, 43300);
  assert.equal(ergebnis.kumuliert.elternteil.wert, 0);

  // Eigentümer-Zuordnung fix (Nutzerentscheidung): massgebend ist der
  // Eigentümer am Heimeintritt — auch wenn die Übertragung mitten im
  // Fenster liegt, wechselt die Zuordnung nicht.
  const mitWechsel = berechneLaufendeKosten({
    eingabe: eingabe({ kanton: 'BE', heimJahr: 2026, uebertragungJahr: 2027 }),
    kantonModell: beFixture(),
    bundModell: bundFixture(),
  });
  assert.equal(zeileFuer(mitWechsel, 2026).eigentuemer, 'elternteil');
  for (const jahr of [2027, 2028, 2029, 2030]) {
    assert.equal(
      zeileFuer(mitWechsel, jahr).eigentuemer,
      'elternteil',
      `${jahr} bleibt Elternteil (fix)`,
    );
  }
  // Gesamtes Fenster dem Elternteil zugerechnet: 3 × 12 500 + 2 × 7 700.
  assert.equal(mitWechsel.kumuliert.elternteil.wert, 12500 * 3 + 7700 * 2);
  assert.equal(mitWechsel.kumuliert.kind.wert, 0);
});

// T5.2 — Wohnrecht-Variante (E3).
test('T5.2: Wohnrecht lässt den Eigenmietwert-Effekt beim Elternteil, übrige Posten gehen ans Kind', () => {
  const mitWohnrecht = berechneLaufendeKosten({
    eingabe: eingabe({
      kanton: 'BE',
      weg: 'schenkung',
      wohnrecht: 'wohnrecht-oder-niessbrauch',
    }),
    kantonModell: beFixture(),
    bundModell: bundFixture(),
  });

  const zeile2028 = zeileFuer(mitWohnrecht, 2028);
  assert.equal(zeile2028.eigenmietwertEffekt.wert, 4800);
  assert.equal(zeile2028.eigenmietwertEffekt.eigentuemer, 'elternteil');
  assert.equal(zeile2028.liegenschaftssteuer.eigentuemer, 'kind');
  assert.equal(zeile2028.vermoegenssteuerEffekt.eigentuemer, 'kind');
  assert.equal(zeile2028.unterhaltsVersicherung.eigentuemer, 'kind');

  for (const jahr of [2029, 2030, 2031, 2032]) {
    const zeile = zeileFuer(mitWohnrecht, jahr);
    assert.equal(zeile.eigenmietwertEffekt.wert, 0, `${jahr}: EM entfällt`);
    assert.equal(zeile.eigenmietwertEffekt.eigentuemer, 'elternteil');
  }
  assert.equal(mitWohnrecht.kumuliert.elternteil.wert, 4800);
  assert.equal(mitWohnrecht.kumuliert.kind.wert, 5 * 7700);

  const ohneWohnrecht = berechneLaufendeKosten({
    eingabe: eingabe({ kanton: 'BE', wohnrecht: 'keins' }),
    kantonModell: beFixture(),
    bundModell: bundFixture(),
  });
  for (const zeile of ohneWohnrecht.reihe) {
    assert.equal(zeile.eigenmietwertEffekt.eigentuemer, 'kind');
  }
  assert.equal(ohneWohnrecht.kumuliert.elternteil.wert, 0);
});

// T5.2c — Gemeinsame Laufende-Kosten-Tabelle (Renderer): Eigentümer je Weg.
function lkKnoten(tag) {
  return {
    tagName: tag,
    kinder: [],
    textContent: '',
    className: '',
    title: '',
    scope: '',
    id: '',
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

function lkFakeDokument() {
  return {
    createElement(tag) {
      return lkKnoten(tag);
    },
    getElementById() {
      return undefined;
    },
  };
}

test('T5.2c: gemeinsame Laufende-Kosten-Tabelle — Eigentümer je Weg', () => {
  const dokument = lkFakeDokument();
  const behaelter = dokument.createElement('section');
  // heimJahr 2027: Eigenmietwert-Effekt weicht 2027/2028 von 2029+ ab
  // (emEnde 1.1.2029) → die Werte sind je Jahr unterschiedlich → Tabelle.
  const ergebnisse = [
    { weg: 'erbfall', ergebnis: berechneLaufendeKosten({
      eingabe: eingabe({
        weg: 'erbfall',
        heimJahr: 2027,
        wohnrecht: 'wohnrecht-oder-niessbrauch',
      }),
      kantonModell: beFixture(),
      bundModell: bundFixture(),
    }) },
    { weg: 'schenkung', ergebnis: berechneLaufendeKosten({
      eingabe: eingabe({
        weg: 'schenkung',
        heimJahr: 2027,
        wohnrecht: 'wohnrecht-oder-niessbrauch',
      }),
      kantonModell: beFixture(),
      bundModell: bundFixture(),
    }) },
    { weg: 'gemischte-schenkung', ergebnis: berechneLaufendeKosten({
      eingabe: eingabe({
        weg: 'gemischte-schenkung',
        heimJahr: 2027,
        wohnrecht: 'wohnrecht-oder-niessbrauch',
      }),
      kantonModell: beFixture(),
      bundModell: bundFixture(),
    }) },
  ];
  rendereAbschnittLaufendeKosten(dokument, behaelter, ergebnisse);

  const section = behaelter.kinder.find((kind) => kind.id === 'ergebnis-laufende-kosten');
  const tabelle = section.kinder.find((kind) => kind.tagName === 'table');
  const kopfZeile = tabelle.kinder
    .find((kind) => kind.tagName === 'thead')
    .kinder[0];
  assert.deepEqual(
    kopfZeile.kinder.map((zelle) => zelle.textContent),
    [
      'Jahr',
      'Eigentümer je Weg',
      'Liegenschaftssteuer',
      'Vermögenssteuer-Effekt',
      'Eigenmietwert-Effekt',
      'Unterhalt/Versicherung',
      'Gesamt',
      'Hinweis',
    ],
  );

  const koerper = tabelle.kinder.find((kind) => kind.tagName === 'tbody');
  assert.equal(koerper.kinder.length, ergebnisse[0].ergebnis.reihe.length);
  // Erbfall: Eigentümer wechselt erst am Erbjahr 2031 (Heim 2027 + 5 − 1,
  // E11) — die erste Zeile 2027 ist elternteil, Schenkung/gemischte kind.
  const ersteEigentuemerZelle = koerper.kinder[0].kinder[1].textContent;
  assert.match(ersteEigentuemerZelle, /Elternteil: Erbfall/);
  assert.match(ersteEigentuemerZelle, /Kind: Schenkung, Gemischte Schenkung/);

  // Kumuliert-Zeile entfernt (Nutzerwunsch).
  assert.equal(
    section.kinder.some((kind) => kind.className === 'summe-laufende-kosten'),
    false,
  );
});

// T5.2d — Abschnitt in Tabellenform (Nutzerentscheidung): auch bei in allen
// Jahren gleichen Werten rendert die Jahrestabelle; die Summen-Zeile trägt
// die kumulierte Berechnung.
test('T5.2d: laufende Kosten Liegenschaft — Jahrestabelle auch bei gleichbleibenden Werten', () => {
  const dokument = lkFakeDokument();
  const behaelter = dokument.createElement('section');
  const ergebnisse = [
    { weg: 'erbfall', ergebnis: berechneLaufendeKosten({
      eingabe: eingabe({
        weg: 'erbfall',
        heimJahr: 2037,
        wohnrecht: 'wohnrecht-oder-niessbrauch',
      }),
      kantonModell: beFixture(),
      bundModell: bundFixture(),
    }) },
    { weg: 'schenkung', ergebnis: berechneLaufendeKosten({
      eingabe: eingabe({
        weg: 'schenkung',
        heimJahr: 2037,
        wohnrecht: 'wohnrecht-oder-niessbrauch',
      }),
      kantonModell: beFixture(),
      bundModell: bundFixture(),
    }) },
    { weg: 'gemischte-schenkung', ergebnis: berechneLaufendeKosten({
      eingabe: eingabe({
        weg: 'gemischte-schenkung',
        heimJahr: 2037,
        wohnrecht: 'wohnrecht-oder-niessbrauch',
      }),
      kantonModell: beFixture(),
      bundModell: bundFixture(),
    }) },
  ];
  rendereAbschnittLaufendeKosten(dokument, behaelter, ergebnisse);

  const section = behaelter.kinder.find((kind) => kind.id === 'ergebnis-laufende-kosten');
  const tabelle = section.kinder.find((kind) => kind.tagName === 'table');
  assert.ok(tabelle, 'Tabelle erwartet');
  const koerper = tabelle.kinder.find((kind) => kind.tagName === 'tbody');
  // Erbfall wechselt am Erbjahr 2041 (Heim 2037 + 5 − 1) zum Kind — die
  // Eigentümer-Zeile (transponiert) zeigt den Wechsel.
  const positionen = koerper.kinder.map(
    (zeile) => zeile.kinder[0].textContent,
  );
  assert.deepEqual(positionen, [
    'Eigentümer je Weg',
    'Liegenschaftssteuer',
    'Vermögenssteuer-Effekt',
    'Eigenmietwert-Effekt',
    'Unterhalt/Versicherung',
    'Gesamt pro Jahr',
    'Hinweis',
  ]);
  const eigentuemerText = koerper.kinder[0].kinder[1].textContent;
  assert.match(eigentuemerText, /Elternteil: Erbfall/);
  assert.match(eigentuemerText, /Kind: Schenkung, Gemischte Schenkung/);
  // Fix: kein Wechsel-Zusatz mehr.
  assert.doesNotMatch(eigentuemerText, /ab 2041/);
  const gesamtText = koerper.kinder
    .find((zeile) => zeile.kinder[0].textContent === 'Gesamt pro Jahr')
    .kinder[1].textContent;
  assert.match(gesamtText, /7'700 CHF/);
});

// T5.3 — Liegenschaftssteuer BE/ZH.
test('T5.3: BE Liegenschaftssteuer als Annahme ≤ 1.5 ‰, ZH 0 mit Quelle', () => {
  const beModell = beFixture();
  const be = berechneLaufendeKosten({
    eingabe: eingabe({ kanton: 'BE' }),
    kantonModell: beModell,
    bundModell: bundFixture(),
  });
  const beParam = beModell.parameter.liegenschaftssteuer;
  assert.equal(beParam.annahme, true);
  assert.ok(beParam.annahmePromille > 0);
  assert.ok(beParam.annahmePromille <= 1.5);
  assert.ok(beParam.maxPromille <= 1.5);
  const beZeile = zeileFuer(be, 2028);
  assert.equal(
    beZeile.liegenschaftssteuer.wert,
    (beParam.annahmePromille / 1000) * 800000,
  );
  assert.equal(beZeile.liegenschaftssteuer.wert, 800);
  assert.equal(beZeile.liegenschaftssteuer.quelle, beParam.quelle);
  assert.equal(beZeile.liegenschaftssteuer.stand, beParam.stand);

  const zhModell = zhFixture();
  const zh = berechneLaufendeKosten({
    eingabe: eingabe({ kanton: 'ZH' }),
    kantonModell: zhModell,
    bundModell: bundFixture(),
  });
  const zhParam = zhModell.parameter.liegenschaftssteuer;
  assert.equal(zhParam.status, 'keine');
  assert.ok(zhParam.quelle.trim().length > 0);
  for (const zeile of zh.reihe) {
    assert.equal(zeile.liegenschaftssteuer.wert, 0);
    assert.equal(zeile.liegenschaftssteuer.quelle, zhParam.quelle);
    assert.equal(zeile.liegenschaftssteuer.stand, zhParam.stand);
  }
});

// T5.4 — Vermögenssteuer-Effekt: Grenzsatz × Vermögensbasis mit Provenance.
test('T5.4: Vermögenssteuer-Effekt BE 900/ZH 600; fehlende Provenance wird abgelehnt', () => {
  const beModell = beFixture();
  const be = berechneLaufendeKosten({
    eingabe: eingabe({ kanton: 'BE' }),
    kantonModell: beModell,
    bundModell: bundFixture(),
  });
  const beZeile = zeileFuer(be, 2028);
  assert.equal(beZeile.vermoegenssteuerEffekt.wert, 900);
  assert.equal(
    beZeile.vermoegenssteuerEffekt.quelle,
    beModell.parameter.vermoegenssteuerGrenzsatz.quelle,
  );
  assert.equal(
    beZeile.vermoegenssteuerEffekt.stand,
    beModell.parameter.vermoegenssteuerGrenzsatz.stand,
  );
  assert.equal(beModell.parameter.vermoegenssteuerGrenzsatz.annahme, true);

  const zhModell = zhFixture();
  const zh = berechneLaufendeKosten({
    eingabe: eingabe({ kanton: 'ZH' }),
    kantonModell: zhModell,
    bundModell: bundFixture(),
  });
  const zhZeile = zeileFuer(zh, 2028);
  assert.equal(zhZeile.vermoegenssteuerEffekt.wert, 600);
  assert.equal(
    zhZeile.vermoegenssteuerEffekt.quelle,
    zhModell.parameter.vermoegenssteuerGrenzsatz.quelle,
  );
  assert.equal(
    zhZeile.vermoegenssteuerEffekt.stand,
    zhModell.parameter.vermoegenssteuerGrenzsatz.stand,
  );

  const ohneProvenance = beFixture();
  ohneProvenance.parameter.vermoegenssteuerGrenzsatz.quelle = null;
  ohneProvenance.parameter.vermoegenssteuerGrenzsatz.stand = null;
  assert.throws(
    () =>
      berechneLaufendeKosten({
        eingabe: eingabe({ kanton: 'BE' }),
        kantonModell: ohneProvenance,
        bundModell: bundFixture(),
      }),
    /vermoegenssteuerGrenzsatz/,
  );
});

// T5.5 — Strukturbruch 2029 (C-002).
test('T5.5: Eigenmietwert 2028 = 4 800, ab 2029 = 0 mit Kennzeichnung; kumuliert 4 800', () => {
  const ergebnis = berechneLaufendeKosten({
    eingabe: eingabe({ kanton: 'BE' }),
    kantonModell: beFixture(),
    bundModell: bundFixture(),
  });

  const zeile2028 = zeileFuer(ergebnis, 2028);
  assert.equal(zeile2028.eigenmietwertEffekt.wert, 4800);
  assert.equal(zeile2028.kennzeichnung, null);

  let kumuliertEm = 0;
  for (const zeile of ergebnis.reihe) {
    kumuliertEm += zeile.eigenmietwertEffekt.wert;
    if (zeile.jahr >= 2029) {
      assert.equal(zeile.eigenmietwertEffekt.wert, 0, `${zeile.jahr}: EM 0`);
      assert.ok(zeile.kennzeichnung, `${zeile.jahr}: Modellgrenze gekennzeichnet`);
      assert.equal(zeile.kennzeichnung.art, 'modellgrenze-eigenmietwert');
      assert.match(zeile.kennzeichnung.text, /2029/);
      assert.match(zeile.kennzeichnung.text, /Modellgrenze/);
      assert.equal(
        zeile.eigenmietwertEffekt.quelle,
        bundFixture().parameter.eigenmietwertEnde.quelle,
      );
    }
  }
  assert.equal(kumuliertEm, 4800);
});

// T5.5b — Kumuliert trägt die Berechnung (FR-011): Komponenten mit Zahlen.
test('T5.5b: kumuliert.gesamt-Quelle nennt die vier Komponenten mit Zahlen', () => {
  const ergebnis = berechneLaufendeKosten({
    eingabe: eingabe({ kanton: 'BE' }),
    kantonModell: beFixture(),
    bundModell: bundFixture(),
  });
  const quelle = ergebnis.kumuliert.gesamt.quelle;
  assert.match(
    quelle,
    /Liegenschaftssteuer \d+ \+ Vermögenssteuer-Effekt \d+ \+ Eigenmietwert-Effekt \d+ \+ Unterhalt\/Versicherung \d+ pro Jahr × 5 Jahre/,
    `Berechnung erwartet, erhalten: ${quelle}`,
  );
  assert.match(quelle, /Werte gerundet/);
  // Die Zahlen sind die Summen der Reihe je Komponente.
  const summe = (feld) =>
    Math.round(ergebnis.reihe.reduce((s, z) => s + z[feld].wert, 0));
  for (const feld of [
    'liegenschaftssteuer',
    'vermoegenssteuerEffekt',
    'eigenmietwertEffekt',
    'unterhaltsVersicherung',
  ]) {
    assert.ok(
      quelle.includes(String(summe(feld))),
      `${feld}: ${summe(feld)} fehlt in «${quelle}»`,
    );
  }
  assert.ok(
    Math.abs(
      ergebnis.kumuliert.gesamt.wert -
        (ergebnis.kumuliert.elternteil.wert + ergebnis.kumuliert.kind.wert),
    ) < 1e-6,
    'gesamt = Elternteil + Kind',
  );
});

// T5.6 — Unterhalts-/Versicherungspauschale mit Provenance und Eigentümerwechsel.
test('T5.6: Pauschale 6 000 mit Quelle/Annahme; Eigentümer wechselt mit (E6)', () => {
  const bundModell = bundFixture();
  const pauschaleParam = bundModell.parameter.unterhaltsVersicherungsPauschale;
  assert.equal(pauschaleParam.annahme, true);
  assert.ok(pauschaleParam.quelle.trim().length > 0);

  const ergebnis = berechneLaufendeKosten({
    eingabe: eingabe({ kanton: 'BE' }),
    kantonModell: beFixture(),
    bundModell,
  });
  for (const zeile of ergebnis.reihe) {
    assert.equal(zeile.unterhaltsVersicherung.wert, 6000);
    assert.equal(zeile.unterhaltsVersicherung.eigentuemer, 'kind');
    assert.equal(zeile.unterhaltsVersicherung.quelle, pauschaleParam.quelle);
    assert.equal(zeile.unterhaltsVersicherung.stand, pauschaleParam.stand);
  }

  const vorUebertragung = berechneLaufendeKosten({
    eingabe: eingabe({ kanton: 'BE', heimJahr: 2026, uebertragungJahr: 2027 }),
    kantonModell: beFixture(),
    bundModell,
  });
  assert.equal(zeileFuer(vorUebertragung, 2026).unterhaltsVersicherung.eigentuemer, 'elternteil');
  // Fix: die Zuordnung wechselt nicht mitten im Fenster.
  assert.equal(zeileFuer(vorUebertragung, 2027).unterhaltsVersicherung.eigentuemer, 'elternteil');
});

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

// T5.7 — Provenance je Wert: Struktur-Scan über das Ergebnisobjekt.
test('T5.7: jeder Ergebniswert trägt nicht-leere quelle und stand', () => {
  const faelle = [
    berechneLaufendeKosten({
      eingabe: eingabe({ kanton: 'BE' }),
      kantonModell: beFixture(),
      bundModell: bundFixture(),
    }),
    berechneLaufendeKosten({
      eingabe: eingabe({
        kanton: 'BE',
        weg: 'schenkung',
        wohnrecht: 'wohnrecht-oder-niessbrauch',
      }),
      kantonModell: beFixture(),
      bundModell: bundFixture(),
    }),
    berechneLaufendeKosten({
      eingabe: eingabe({ kanton: 'ZH' }),
      kantonModell: zhFixture(),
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
});
