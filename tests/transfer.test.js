// Transfers-Engine: Erb-/Schenkungssteuer, gemischte Schenkung, Transferabgaben
// (Ticket #2.4, Testdesign Stage 3 T4.1–T4.10; Orakel: Akzeptanzkriterien #4,
// docs/design.md §4.2/§8/§10, docs/requirements.md FR-008–FR-010, NFR-006).
//
// Fixture-Kantonsmodelle stehen in dieser Testdatei (Design §8), nicht in public/data/.
// Fixture-Basis: amtlicher Wert = Verkehrswert = CHF 800 000.

import test from 'node:test';
import assert from 'node:assert/strict';

import { berechneTransfer } from '../public/src/engines/transfer.js';
import { rendereAbschnittTransfer } from '../public/src/ui/abschnitt-transfer.js';

function beFixture() {
  return {
    kanton: 'BE',
    name: 'Bern',
    modellVersion: '2026-12-16',
    stichtag: '2026-01-01',
    parameter: {
      erbSchenkungsSteuer: {
        nachkommenBefreit: true,
        bemessung: 'amtlicher-wert',
        quelle: 'Art. 9 ESchG BE (belex 662.1) — Befreiung direkte Nachkommen',
        stand: '2026-12-16',
      },
      gemischteSchenkung: {
        bemessung: 'differenz-amtlicher-wert',
        vermutungProzent: 25,
        quelle: 'TaxInfo BE zu Art. 8/15 ESchG (Schenkungssteuer)',
        stand: '2026-12-16',
      },
      handaenderungssteuer: {
        erhoben: true,
        satzProzent: 1.8,
        nachkommenBefreit: true,
        erbgangBefreit: true,
        bemessung: 'gegenleistung',
        quelle: 'Art. 6/11 HStG BE (belex 215.326.2)',
        stand: '2026-12-16',
      },
      grundstueckgewinnsteuer: {
        aufschub: 'vollstaendig',
        quelle: 'BGer 9C_271/2025 (BGE 152 II 437); TaxInfo BE 23.7.2026',
        stand: '2026-12',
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
      erbSchenkungsSteuer: {
        nachkommenBefreit: true,
        bemessung: 'verkehrswert',
        quelle: '§ 11 ESchG ZH (LS 632.1)',
        stand: '2026-12-16',
      },
      gemischteSchenkung: {
        bemessung: 'differenz-verkehrswert',
        vermutungProzent: 25,
        quelle: '§ 11 ESchG ZH; BGE 2C_785/2020; Zürcher Richtschnur',
        stand: '2026-12-16',
      },
      handaenderungssteuer: {
        erhoben: false,
        gebuehrenPromille: 1,
        gebuehrenMinimumChf: 100,
        bemessung: 'verkehrswert',
        quelle: 'NotGebV ZH Anhang Ziff. 1.1.1/2.2.1 i.V.m. § 6 (je 1 ‰ des Verkehrswerts, min. CHF 100)',
        stand: '2026-12-16',
      },
      grundstueckgewinnsteuer: {
        aufschub: 'vollstaendig',
        quelle: 'BGer 9C_271/2025 (BGE 152 II 437)',
        stand: '2026-12',
      },
    },
  };
}

function eingabe({
  kanton = 'BE',
  weg = 'erbfall',
  verkehrswertChf = 800000,
  steuerwertChf = 800000,
  gegenleistungChf = 0,
} = {}) {
  return {
    kanton,
    liegenschaft: { verkehrswertChf, steuerwertChf, hypothekChf: 0 },
    weg,
    uebertragung: { jahr: 2027, gegenleistungChf },
    heimEintritt: { jahr: 2028 },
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

// T4.1 — BE Erbfall.
test('T4.1: BE Erbfall — Steuer 0 mit Befreiungsquelle, HandÄSt 0, GGSt vollständig aufgeschoben', () => {
  const ergebnis = berechneTransfer(eingabe({ kanton: 'BE', weg: 'erbfall' }), beFixture());
  assert.equal(ergebnis.erbSchenkungsSteuer.wert, 0);
  assert.equal(ergebnis.erbSchenkungsSteuer.befreit, true);
  assert.match(ergebnis.erbSchenkungsSteuer.quelle, /Art\. 9 ESchG BE/);
  assert.ok(ergebnis.erbSchenkungsSteuer.stand.trim().length > 0);
  assert.equal(ergebnis.handaenderungssteuer.wert, 0);
  assert.equal(ergebnis.grundstueckgewinnsteuer.aufschub.wert, 'vollstaendig');
  assert.ok(ergebnis.grundstueckgewinnsteuer.latenteSteuerHinweis.trim().length > 0);
});

// T4.2 — BE Schenkung.
test('T4.2: BE Schenkung — Steuer 0 (befreit), HandÄSt 0 (Nachkommen befreit)', () => {
  const ergebnis = berechneTransfer(
    eingabe({ kanton: 'BE', weg: 'schenkung' }),
    beFixture(),
  );
  assert.equal(ergebnis.erbSchenkungsSteuer.wert, 0);
  assert.equal(ergebnis.erbSchenkungsSteuer.befreit, true);
  assert.equal(ergebnis.handaenderungssteuer.wert, 0);
  assert.equal(ergebnis.handaenderungssteuer.befreit, true);
});

// T4.3 — BE gemischte Schenkung, Gegenleistung 600 000.
test('T4.3: BE gemischte Schenkung — Zuwendung 200 000, Steuer 0, HandÄSt 0', () => {
  const ergebnis = berechneTransfer(
    eingabe({ kanton: 'BE', weg: 'gemischte-schenkung', gegenleistungChf: 600000 }),
    beFixture(),
  );
  assert.equal(ergebnis.gemischteSchenkung.bejaht.wert, true);
  assert.equal(ergebnis.gemischteSchenkung.differenz.wert, 200000);
  assert.equal(ergebnis.steuerbareZuwendung.wert, 200000);
  assert.equal(ergebnis.erbSchenkungsSteuer.wert, 0);
  assert.equal(ergebnis.erbSchenkungsSteuer.befreit, true);
  assert.equal(ergebnis.handaenderungssteuer.wert, 0);
});

// T4.4 — BE Grenzfall «bis höchstens»: Gleichheit bleibt gemischte Schenkung.
test('T4.4: BE Grenzfall — Gegenleistung = amtlicher Wert: bejaht, Differenz 0, keine HandÄSt', () => {
  const ergebnis = berechneTransfer(
    eingabe({ kanton: 'BE', weg: 'gemischte-schenkung', gegenleistungChf: 800000 }),
    beFixture(),
  );
  assert.equal(ergebnis.gemischteSchenkung.bejaht.wert, true);
  assert.equal(ergebnis.gemischteSchenkung.differenz.wert, 0);
  assert.equal(ergebnis.steuerbareZuwendung.wert, 0);
  assert.equal(ergebnis.handaenderungssteuer.wert, 0);
  assert.notEqual(ergebnis.handaenderungssteuer.wert, 14400);
});

// T4.5 — BE entgeltlicher Fall, Gegenleistung 850 000 > amtlicher Wert.
// Handänderungssteuer-Basis per HG/HStG BE Art. 6 verifiziert: Gegenleistung
// (nicht amtlicher Wert) → 1.8 % × 850 000 = 15 300 (Design-Lücke T4.5).
test('T4.5: BE entgeltlich — Differenz 0, HandÄSt 1.8 % der Gegenleistung, GGSt-Hinweis voller Verkauf', () => {
  const ergebnis = berechneTransfer(
    eingabe({ kanton: 'BE', weg: 'gemischte-schenkung', gegenleistungChf: 850000 }),
    beFixture(),
  );
  assert.equal(ergebnis.gemischteSchenkung.bejaht.wert, false);
  assert.equal(ergebnis.gemischteSchenkung.differenz.wert, 0);
  assert.equal(ergebnis.steuerbareZuwendung.wert, 0);
  assert.equal(ergebnis.handaenderungssteuer.wert, 15300);
  assert.equal(ergebnis.handaenderungssteuer.wert, (850000 * 1.8) / 100);
  assert.match(ergebnis.grundstueckgewinnsteuer.hinweis, /vollen Verkauf/);
  assert.equal(ergebnis.grundstueckgewinnsteuer.aufschub.wert, 'keiner');
});

// T4.6 — ZH Erbfall + Schenkung.
test('T4.6: ZH Erbfall/Schenkung — Steuer 0 (§ 11 ESchG ZH), keine HandÄSt, Gebühren nur lebzeitig', () => {
  for (const weg of ['erbfall', 'schenkung']) {
    const ergebnis = berechneTransfer(
      eingabe({ kanton: 'ZH', weg }),
      zhFixture(),
    );
    assert.equal(ergebnis.erbSchenkungsSteuer.wert, 0, `${weg}: Steuer 0`);
    assert.match(ergebnis.erbSchenkungsSteuer.quelle, /§ 11 ESchG ZH/);
    assert.equal(ergebnis.handaenderungssteuer.wert, 0, `${weg}: keine HandÄSt`);
    assert.equal(ergebnis.handaenderungssteuer.erhoben, false);
    if (weg === 'erbfall') {
      assert.equal(ergebnis.notariatsgebuehr.wert, 0);
      assert.equal(ergebnis.grundbuchgebuehr.wert, 0);
    } else {
      assert.equal(ergebnis.notariatsgebuehr.wert, 800);
      assert.equal(ergebnis.grundbuchgebuehr.wert, 800);
    }
  }
});

// T4.7 — ZH gemischte Schenkung, Vermutung greift (27.5 % ≥ 25 %).
test('T4.7: ZH gemischte Schenkung 580 000 — Differenz 220 000 = 27.5 %, Vermutung greift, Steuer 0', () => {
  const ergebnis = berechneTransfer(
    eingabe({ kanton: 'ZH', weg: 'gemischte-schenkung', gegenleistungChf: 580000 }),
    zhFixture(),
  );
  assert.equal(ergebnis.gemischteSchenkung.differenz.wert, 220000);
  assert.equal(ergebnis.gemischteSchenkung.differenzProzent.wert, 27.5);
  assert.equal(ergebnis.gemischteSchenkung.vermutungProzent.wert, 25);
  assert.equal(ergebnis.gemischteSchenkung.vermutungGreift.wert, true);
  assert.equal(ergebnis.gemischteSchenkung.bejaht.wert, true);
  assert.equal(ergebnis.steuerbareZuwendung.wert, 220000);
  assert.equal(ergebnis.erbSchenkungsSteuer.wert, 0);
  assert.equal(ergebnis.erbSchenkungsSteuer.befreit, true);
  assert.equal(ergebnis.notariatsgebuehr.wert, 800);
  assert.equal(ergebnis.grundbuchgebuehr.wert, 800);
});

// T4.8 — ZH gemischte Schenkung unter der Vermutung (22.5 % < 25 %).
test('T4.8: ZH gemischte Schenkung 620 000 — 22.5 % < 25 %: entgeltlicher Kauf, Zuwendung 0', () => {
  const ergebnis = berechneTransfer(
    eingabe({ kanton: 'ZH', weg: 'gemischte-schenkung', gegenleistungChf: 620000 }),
    zhFixture(),
  );
  assert.equal(ergebnis.gemischteSchenkung.differenz.wert, 180000);
  assert.equal(ergebnis.gemischteSchenkung.differenzProzent.wert, 22.5);
  assert.equal(ergebnis.gemischteSchenkung.vermutungGreift.wert, false);
  assert.equal(ergebnis.gemischteSchenkung.bejaht.wert, false);
  assert.equal(ergebnis.steuerbareZuwendung.wert, 0);
  assert.match(ergebnis.gemischteSchenkung.hinweis, /entgeltlicher Kauf/);
  assert.match(ergebnis.gemischteSchenkung.hinweis, /Verkehrswert/);
});

// T4.9 — ZH Gebühren 1 ‰ je, Mindest-Deckel CHF 100 je.
test('T4.9: ZH Gebühren — 800 + 800 bei Basis 800 000; Mindest-Deckel je 100 bei Basis 60 000', () => {
  const gross = berechneTransfer(
    eingabe({ kanton: 'ZH', weg: 'schenkung', verkehrswertChf: 800000, steuerwertChf: 800000 }),
    zhFixture(),
  );
  assert.equal(gross.notariatsgebuehr.wert, 800);
  assert.equal(gross.grundbuchgebuehr.wert, 800);

  const klein = berechneTransfer(
    eingabe({ kanton: 'ZH', weg: 'schenkung', verkehrswertChf: 60000, steuerwertChf: 60000 }),
    zhFixture(),
  );
  assert.equal(klein.notariatsgebuehr.wert, 100);
  assert.equal(klein.grundbuchgebuehr.wert, 100);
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

// T4.10 — Provenance je Wert: Struktur-Scan über das Ergebnisobjekt.
test('T4.10: jeder Ergebniswert trägt nicht-leere quelle und stand', () => {
  const faelle = [
    berechneTransfer(eingabe({ kanton: 'BE', weg: 'erbfall' }), beFixture()),
    berechneTransfer(
      eingabe({ kanton: 'BE', weg: 'gemischte-schenkung', gegenleistungChf: 600000 }),
      beFixture(),
    ),
    berechneTransfer(
      eingabe({ kanton: 'BE', weg: 'gemischte-schenkung', gegenleistungChf: 850000 }),
      beFixture(),
    ),
    berechneTransfer(eingabe({ kanton: 'ZH', weg: 'erbfall' }), zhFixture()),
    berechneTransfer(
      eingabe({ kanton: 'ZH', weg: 'gemischte-schenkung', gegenleistungChf: 580000 }),
      zhFixture(),
    ),
    berechneTransfer(
      eingabe({ kanton: 'ZH', weg: 'gemischte-schenkung', gegenleistungChf: 620000 }),
      zhFixture(),
    ),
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

// T4.12 — Gemeinsame Transfer-Tabelle über alle Wege (Renderer).
function transferKnoten(tag) {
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
  };
}

function transferFakeDokument() {
  return {
    createElement(tag) {
      return transferKnoten(tag);
    },
    getElementById() {
      return undefined;
    },
  };
}

test('T4.12: gemeinsame Transfer-Tabelle — Spalte je Weg, fehlende Positionen «—»', () => {
  const dokument = transferFakeDokument();
  const behaelter = dokument.createElement('section');
  rendereAbschnittTransfer(
    dokument,
    behaelter,
    [
      berechneTransfer(eingabe({ kanton: 'BE', weg: 'erbfall' }), beFixture()),
      berechneTransfer(eingabe({ kanton: 'BE', weg: 'schenkung' }), beFixture()),
      berechneTransfer(
        eingabe({
          kanton: 'BE',
          weg: 'gemischte-schenkung',
          gegenleistungChf: 600000,
        }),
        beFixture(),
      ),
    ],
  );

  const section = behaelter.kinder[0];
  const tabelle = section.kinder.find((kind) => kind.tagName === 'table');
  assert.ok(tabelle, 'Transfer-Tabelle fehlt');
  const kopfZeile = tabelle.kinder
    .find((kind) => kind.tagName === 'thead')
    .kinder[0];
  assert.deepEqual(
    kopfZeile.kinder.map((zelle) => zelle.textContent),
    ['Position', 'Erbfall', 'Schenkung', 'Gemischte Schenkung'],
  );

  const koerper = tabelle.kinder.find((kind) => kind.tagName === 'tbody');
  const reihen = koerper.kinder;
  const gemischtReihe = reihen.find(
    (zeile) => zeile.kinder[0].textContent === 'Gemischte Schenkung',
  );
  assert.ok(gemischtReihe, 'Zeile «Gemischte Schenkung» fehlt');
  assert.equal(gemischtReihe.kinder[1].textContent, '—');
  assert.equal(gemischtReihe.kinder[2].textContent, '—');
  assert.match(gemischtReihe.kinder[3].textContent, /bejaht/);

  const listen = section.kinder.filter((kind) => kind.tagName === 'ul');
  // GGSt-Hinweise entfernt (Nutzerwunsch); im bejaht-Fall gibt es keinen
  // Hinweis (nur der verneinte Fall trägt eine Begründung, T4.12b).
  assert.equal(listen.length, 0, 'keine Hinweisliste im bejaht-Fall');
});

// T4.12b — Verneint-Pfad: Begründung in der Hinweisliste, nicht im Wert.
test('T4.12b: gemeinsame Transfer-Tabelle, verneint — Hinweis «Gemischte Schenkung verneint» in der Liste', () => {
  const dokument = transferFakeDokument();
  const behaelter = dokument.createElement('section');
  rendereAbschnittTransfer(
    dokument,
    behaelter,
    [
      berechneTransfer(
        eingabe({
          kanton: 'BE',
          weg: 'gemischte-schenkung',
          gegenleistungChf: 850000,
        }),
        beFixture(),
      ),
    ],
  );

  const section = behaelter.kinder[0];
  const koerper = section.kinder
    .find((kind) => kind.tagName === 'table')
    .kinder.find((kind) => kind.tagName === 'tbody');
  const gemischtReihe = koerper.kinder.find(
    (zeile) => zeile.kinder[0].textContent === 'Gemischte Schenkung',
  );
  assert.match(gemischtReihe.kinder[1].textContent, /verneint/);
  assert.match(gemischtReihe.kinder[1].textContent, /Differenz 0/);

  const listen = section.kinder.filter((kind) => kind.tagName === 'ul');
  assert.equal(listen.length, 1);
  const hinweisTexte = listen[0].kinder.map((punkt) => punkt.textContent);
  const verneintText = hinweisTexte.find((text) =>
    text.includes('Gemischte Schenkung verneint'),
  );
  assert.ok(verneintText, 'Verneint-Begründung fehlt in der Hinweisliste');
  assert.match(verneintText, /amtlichen Wert/);
});
