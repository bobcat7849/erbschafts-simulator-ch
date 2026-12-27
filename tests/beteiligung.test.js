// Beteiligung des Kindes und Erbfall-Mechanismen — Ticket #2.7, Testdesign
// Stage 3 T7.1–T7.9 (angepasst per Kommentar 7798471707: E9-konforme
// Erbfall-Variante T7.9, T7.1 als Formel-Fixture). Fixture-Modelle stehen in
// dieser Testdatei (Design §8), nicht in public/data/ (Ausnahme: T7.8 liest
// bund.json für den Rechtstand-Pin).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { berechneEL } from '../public/src/engines/el.js';
import { berechneBeteiligung } from '../public/src/engines/beteiligung.js';
import {
  rendereAbschnittBeteiligung,
  rendereAbschnittNachlass,
} from '../public/src/ui/abschnitt-beteiligung.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const BUND_JSON = path.join(ROOT, 'public', 'data', 'bund.json');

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
      elRueckerstattung: {
        jahre: 10,
        nachlassFreibetragChf: 40000,
        quelle: 'Art. 16a/16b ELG (Testquelle)',
        stand: '2026-12-16',
      },
    },
  };
}

function eingabe({
  kanton = 'ZH',
  weg = 'erbfall',
  uebertragungJahr = 2031,
  heimJahr = 2028,
  prognosejahre = 5,
  uebrigesReinvermoegenChf = 10000,
  verkehrswertChf = 800000,
  hypothekChf = 200000,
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
      pflegestufe: 6,
      hotellerieBetreuungChfTag: 100,
      prognosejahre,
      bemessungssatzModus: 'kanton',
    },
  };
}

// Formel-Fixture gemäss Input-Schnittstelle von #6 (`berechneEL`-Ergebnis).
function elVerlaufFixture({
  vonJahr = 2028,
  betraege = [61660, 61660, 61660],
} = {}) {
  const reihe = betraege.map((wert, index) => ({
    jahr: vonJahr + index,
    elAnspruch: {
      wert,
      quelle: 'Testquelle EL-Anspruch',
      stand: '2026-12-16',
    },
  }));
  const summe = reihe.reduce((gesamt, zeile) => gesamt + zeile.elAnspruch.wert, 0);
  return {
    reihe,
    kumuliert: {
      wert: summe,
      quelle: 'Testquelle Summe EL-Anspruch',
      stand: '2026-12-16',
    },
  };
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

function erstelleKnoten(tag) {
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

function sammleTexte(knoten) {
  const texte = [];
  if (
    typeof knoten.textContent === 'string' &&
    knoten.textContent.length > 0
  ) {
    texte.push(knoten.textContent);
  }
  for (const kind of knoten.kinder ?? []) {
    texte.push(...sammleTexte(kind));
  }
  return texte;
}

function normalisiere(text) {
  return String(text)
    .replace(/[\u2019\u2018'\u00a0\u202f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function rendereInFakeDom(ergebnis) {
  const dokument = fakeDokument();
  const behaelter = dokument.createElement('section');
  const gruppen = [
    { wege: [ergebnis.weg ?? 'erbfall'], beteiligung: ergebnis },
  ];
  // Der Nachlass (Kennzahl 1) lebt im eigenen Abschnitt.
  rendereAbschnittNachlass(dokument, behaelter, gruppen);
  rendereAbschnittBeteiligung(dokument, behaelter, gruppen);
  return normalisiere(sammleTexte(behaelter).join(' · '));
}

// T7.1 — Erbfall-Rückerstattungs-Formel (Formel-Fixture gemäss T7.1-Präzisierung).
test('T7.1: Erbfall — Nachlass 610 000, EL 3 × 61 660 = 184 980 → Rückerstattung min(184 980, 570 000) = 184 980; 10-Jahres-Cap', () => {
  const ergebnis = berechneBeteiligung({
    eingabe: eingabe({ weg: 'erbfall', uebertragungJahr: 2031 }),
    bundModell: bundFixture(),
    elVerlauf: elVerlaufFixture({ vonJahr: 2028, betraege: [61660, 61660, 61660] }),
  });

  assert.equal(ergebnis.nachlass.wert, 610000);
  assert.equal(ergebnis.elBezuege.wert, 184980);
  assert.equal(ergebnis.elLetzteJahre.wert, 184980);
  assert.equal(ergebnis.rueckerstattung.wert, 184980);
  assert.equal(ergebnis.rueckerstattung.freibetrag, 40000);
  assert.equal(ergebnis.rueckerstattung.bemessungsNachlass, 570000);

  // 10-Jahres-Cap: 11 Jahre à 50 000 (2020–2030), Tod 2032 (E11: heim 2028
  // + 5 − 1) → nur 2022–2030 (9 × 50 000) zählen; die Rückerstattung bleibt
  // bei 450 000 statt 550 000.
  const mitAltjahr = berechneBeteiligung({
    eingabe: eingabe({ weg: 'erbfall', uebertragungJahr: 2031 }),
    bundModell: bundFixture(),
    elVerlauf: elVerlaufFixture({
      vonJahr: 2020,
      betraege: Array.from({ length: 11 }, () => 50000),
    }),
  });
  assert.equal(mitAltjahr.elLetzteJahre.wert, 450000);
  assert.equal(mitAltjahr.rueckerstattung.wert, 450000);
});

// T7.2 — Cap durch kleinen Nachlass.
test('T7.2: kleiner Nachlass 50 000, EL-Bezüge 800 000 → Rückerstattung min(800 000, 10 000) = 10 000', () => {
  const ergebnis = berechneBeteiligung({
    eingabe: eingabe({
      weg: 'erbfall',
      uebertragungJahr: 2031,
      verkehrswertChf: 240000,
      hypothekChf: 200000,
      uebrigesReinvermoegenChf: 10000,
    }),
    bundModell: bundFixture(),
    elVerlauf: elVerlaufFixture({ vonJahr: 2028, betraege: [800000] }),
  });

  assert.equal(ergebnis.nachlass.wert, 50000);
  assert.equal(ergebnis.elLetzteJahre.wert, 800000);
  assert.equal(ergebnis.rueckerstattung.wert, 10000);
});

// T7.3 — Freibetragsgrenze 40 000.
test('T7.3: Nachlass 35 000 und exakt 40 000 → Rückerstattung je 0 mit Begründung', () => {
  const unter = berechneBeteiligung({
    eingabe: eingabe({
      weg: 'erbfall',
      uebertragungJahr: 2031,
      verkehrswertChf: 225000,
      hypothekChf: 200000,
      uebrigesReinvermoegenChf: 10000,
    }),
    bundModell: bundFixture(),
    elVerlauf: elVerlaufFixture({ vonJahr: 2028, betraege: [100000] }),
  });
  assert.equal(unter.nachlass.wert, 35000);
  assert.equal(unter.rueckerstattung.wert, 0);
  assert.match(unter.rueckerstattung.begruendung, /Freibetrag/);
  assert.match(unter.rueckerstattung.begruendung, /Art\. 16a/);

  const exakt = berechneBeteiligung({
    eingabe: eingabe({
      weg: 'erbfall',
      uebertragungJahr: 2031,
      verkehrswertChf: 230000,
      hypothekChf: 200000,
      uebrigesReinvermoegenChf: 10000,
    }),
    bundModell: bundFixture(),
    elVerlauf: elVerlaufFixture({ vonJahr: 2028, betraege: [100000] }),
  });
  assert.equal(exakt.nachlass.wert, 40000);
  assert.equal(exakt.rueckerstattung.wert, 0);
  assert.match(exakt.rueckerstattung.begruendung, /Freibetrag/);
});

// T7.4 — Schenkungs-Weg (Kernvergleich).
test('T7.4: Schenkung — Nachlass ohne Haus 10 000, EL 5 × 61 660 = 308 300 → Rückerstattung 0; EL-Bezüge > Erbfall', () => {
  const schenkung = berechneBeteiligung({
    eingabe: eingabe({
      weg: 'schenkung',
      uebertragungJahr: 2027,
      heimJahr: 2028,
      prognosejahre: 5,
    }),
    bundModell: bundFixture(),
    elVerlauf: elVerlaufFixture({
      vonJahr: 2028,
      betraege: [61660, 61660, 61660, 61660, 61660],
    }),
  });

  assert.equal(schenkung.nachlass.wert, 10000);
  assert.equal(schenkung.elBezuege.wert, 308300);
  assert.equal(schenkung.rueckerstattung.wert, 0);

  const erbfall = berechneBeteiligung({
    eingabe: eingabe({ weg: 'erbfall', uebertragungJahr: 2031 }),
    bundModell: bundFixture(),
    elVerlauf: elVerlaufFixture({ vonJahr: 2028, betraege: [0, 0, 0] }),
  });
  assert.ok(
    schenkung.elBezuege.wert > erbfall.elBezuege.wert,
    'Schenkungs-Weg muss höhere kumulierte EL-Bezüge ausweisen als der Erbfall',
  );
  assert.equal(typeof schenkung.elBezuege.wert, 'number');
  assert.equal(typeof schenkung.rueckerstattung.wert, 'number');
});

// T7.5 — Pflichtteil als Rückgriffs-Begrenzung.
test('T7.5: Pflichtteil ½ × 610 000 = 305 000 (Art. 470/471 ZGB); Sozialhilfe-Rückgriff 350 000 auf 305 000 begrenzt (SKOS)', () => {
  const ergebnis = berechneBeteiligung({
    eingabe: eingabe({ weg: 'erbfall', uebertragungJahr: 2031 }),
    bundModell: bundFixture(),
    elVerlauf: elVerlaufFixture(),
    sozialhilfeRueckgriffChf: 350000,
  });

  assert.equal(ergebnis.pflichtteil.wert, 305000);
  assert.match(ergebnis.pflichtteil.quelle, /Art\. 470\/471 ZGB/);
  assert.equal(ergebnis.sozialhilfeRueckgriff.wert, 305000);
  assert.equal(ergebnis.sozialhilfeRueckgriff.gefordert, 350000);
  assert.equal(ergebnis.sozialhilfeRueckgriff.begrenzt, true);
  assert.match(ergebnis.sozialhilfeRueckgriff.quelle, /SKOS/);
  assert.match(ergebnis.sozialhilfeRueckgriff.hinweis, /SKOS/);

  const unbegrenzt = berechneBeteiligung({
    eingabe: eingabe({ weg: 'erbfall', uebertragungJahr: 2031 }),
    bundModell: bundFixture(),
    elVerlauf: elVerlaufFixture(),
    sozialhilfeRueckgriffChf: 100000,
  });
  assert.equal(unbegrenzt.sozialhilfeRueckgriff.wert, 100000);
  assert.equal(unbegrenzt.sozialhilfeRueckgriff.begrenzt, false);
});

// T7.6 — Hinweise mit Quelle, ohne numerische Wirkung.
test('T7.6: vier Hinweis-Bausteine mit Quelle (Art. 22 ELV generisch, Pfandeinbehalt generisch/E7, Art. 328 ZGB, Art. 626/627 ZGB ohne Betrag)', () => {
  const ergebnis = berechneBeteiligung({
    eingabe: eingabe({ weg: 'schenkung', uebertragungJahr: 2027 }),
    bundModell: bundFixture(),
    elVerlauf: elVerlaufFixture(),
  });

  const erwartet = [
    {
      regel: 'rueckzahlbare-vorschuesse',
      quelleMuster: [/Art\. 22 ELV/, /generisch/i],
    },
    { regel: 'pfandeinbehalt', quelleMuster: [/generisch/i, /E7/] },
    {
      regel: 'verwandtenunterstuetzung',
      quelleMuster: [/Art\. 328 ZGB/],
    },
    { regel: 'erbvorbezug', quelleMuster: [/Art\. 626\/627 ZGB/] },
  ];

  assert.ok(Array.isArray(ergebnis.hinweise));
  for (const { regel, quelleMuster } of erwartet) {
    const hinweis = ergebnis.hinweise.find((eintrag) => eintrag.regel === regel);
    assert.ok(hinweis, `Hinweis «${regel}» fehlt`);
    assert.ok(
      typeof hinweis.quelle === 'string' && hinweis.quelle.trim().length > 0,
      `${regel}: quelle fehlt`,
    );
    assert.ok(
      typeof hinweis.stand === 'string' && hinweis.stand.trim().length > 0,
      `${regel}: stand fehlt`,
    );
    assert.ok(
      typeof hinweis.text === 'string' && hinweis.text.trim().length > 0,
      `${regel}: text fehlt`,
    );
    for (const muster of quelleMuster) {
      assert.match(`${hinweis.quelle} ${hinweis.text}`, muster, `${regel}: Quelle/Text passt nicht`);
    }
  }

  const erbvorbezug = ergebnis.hinweise.find(
    (eintrag) => eintrag.regel === 'erbvorbezug',
  );
  assert.equal('wert' in erbvorbezug, false, 'Erbvorbezug darf keinen Betrag tragen');
  assert.equal('betrag' in erbvorbezug, false, 'Erbvorbezug darf keinen Betrag tragen');
  for (const hinweis of ergebnis.hinweise) {
    for (const wert of Object.values(hinweis)) {
      assert.equal(typeof wert, 'string', 'Hinweis-Bausteine sind rein textlich');
    }
  }
});

// T7.7 — Provenance + Rundung.
test('T7.7: jeder Wert trägt quelle und stand; Anzeige rundet auf ganze Franken', () => {
  const faelle = [
    berechneBeteiligung({
      eingabe: eingabe({ weg: 'erbfall', uebertragungJahr: 2031 }),
      bundModell: bundFixture(),
      elVerlauf: elVerlaufFixture(),
      sozialhilfeRueckgriffChf: 350000,
    }),
    berechneBeteiligung({
      eingabe: eingabe({ weg: 'schenkung', uebertragungJahr: 2027 }),
      bundModell: bundFixture(),
      elVerlauf: elVerlaufFixture(),
    }),
    berechneBeteiligung({
      eingabe: eingabe({ weg: 'gemischte-schenkung', uebertragungJahr: 2027 }),
      bundModell: bundFixture(),
      elVerlauf: elVerlaufFixture(),
    }),
  ];

  for (const ergebnis of faelle) {
    const werte = sammleWertObjekte(ergebnis);
    assert.ok(werte.length >= 6, 'mindestens sechs Ergebniswerte erwartet');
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

  // Anzeige ganze Franken: 610 000.6 → 610 001 CHF, keine Nachkommastellen.
  const gerundet = berechneBeteiligung({
    eingabe: eingabe({
      weg: 'erbfall',
      uebertragungJahr: 2031,
      verkehrswertChf: 800000.6,
    }),
    bundModell: bundFixture(),
    elVerlauf: elVerlaufFixture(),
  });
  assert.equal(gerundet.nachlass.wert, 610000.6);
  const text = rendereInFakeDom(gerundet);
  assert.ok(text.includes('610 001 CHF'), `Anzeige nicht auf ganze Franken gerundet: ${text}`);
  assert.doesNotMatch(text, /\d+[.,]\d+ CHF/);
});

// T7.8 — Rechtstand-Pin Rückerstattungs-Konstanten gegen bund.json.
test('T7.8: bund.json pinnt jahre 10 und nachlassFreibetragChf 40 000 (Art. 16a/16b ELG); Engine reproduziert T7.1 mit ausgeliefertem Modell', async () => {
  const bund = JSON.parse(await readFile(BUND_JSON, 'utf8'));
  const rueck = bund.parameter.elRueckerstattung;
  assert.ok(rueck, 'elRueckerstattung in bund.json fehlt');
  assert.equal(rueck.jahre, 10);
  assert.equal(rueck.nachlassFreibetragChf, 40000);
  assert.match(rueck.quelle, /Art\. 16a\/16b ELG/);
  assert.ok(rueck.stand.trim().length > 0);

  const ergebnis = berechneBeteiligung({
    eingabe: eingabe({ weg: 'erbfall', uebertragungJahr: 2031 }),
    bundModell: bund,
    elVerlauf: elVerlaufFixture({ vonJahr: 2028, betraege: [61660, 61660, 61660] }),
  });
  assert.equal(ergebnis.rueckerstattung.wert, 184980);
});

// T7.9 — Erbfall-Weg E9-konform (end-to-end über #6-Verlauf).
test('T7.9: Erbfall E9 — Haus ab Eintrittsjahr voll im Reinvermögen → EL 0 je Jahr; Tod im Jahr 3: Nachlass 610 000, Rückerstattung 0', () => {
  const erbfallEingabe = eingabe({
    weg: 'erbfall',
    uebertragungJahr: 2031,
    heimJahr: 2028,
    prognosejahre: 5,
    verkehrswertChf: 800000,
    hypothekChf: 200000,
    uebrigesReinvermoegenChf: 10000,
  });
  const el = berechneEL({
    eingabe: erbfallEingabe,
    kantonModell: zhFixture(),
    bundModell: bundFixture(),
  });

  for (const jahr of [2028, 2029, 2030]) {
    const zeile = el.reihe.find((eintrag) => eintrag.jahr === jahr);
    assert.ok(zeile, `EL-Zeile ${jahr} fehlt`);
    assert.equal(zeile.vermoegen.wert, 610000, `${jahr}: Haus zählt voll netto`);
    assert.equal(zeile.elAnspruch.wert, 0, `${jahr}: EL 0`);
  }

  const ergebnis = berechneBeteiligung({
    eingabe: erbfallEingabe,
    bundModell: bundFixture(),
    elVerlauf: el,
  });
  assert.equal(ergebnis.elBezuege.wert, 0);
  assert.equal(ergebnis.nachlass.wert, 610000);
  assert.equal(ergebnis.rueckerstattung.wert, 0);

  const text = rendereInFakeDom(ergebnis);
  // Nutzerentscheidung: Kumuliert- und Begründungs-Texte entfernt; die
  // Werte stehen in den Tabellen-Zeilen.
  assert.ok(
    text.includes('Kumulierte EL-Bezüge · 0 CHF'),
    `kumulierte EL-Bezüge fehlen im Ergebnisabschnitt: ${text}`,
  );
  assert.ok(
    text.includes('Nachlass · 610 000 CHF'),
    `Nachlass fehlt im Ergebnisabschnitt: ${text}`,
  );
  assert.ok(
    text.includes('EL-Rückerstattung durch Erben · 0 CHF'),
    `Rückerstattung fehlt im Ergebnisabschnitt: ${text}`,
  );
  assert.doesNotMatch(text, /Keine EL-Rückerstattung/);
});

// T7.10 — Nachlass-Abschnitt (Kennzahl 1): Titel, Wert je Gruppe,
// Berechnungs-Zeile; die Beteiligungstabelle enthält die Nachlass-Zeile nicht.
test('T7.10: Nachlass-Abschnitt — Titel «1 · Nachlass», Wert je Weg, Berechnung im Abschnitt', () => {
  const dokument = fakeDokument();
  const behaelter = dokument.createElement('section');
  const ergebnis = berechneBeteiligung({
    eingabe: eingabe({ weg: 'erbfall', uebertragungJahr: 2031 }),
    bundModell: bundFixture(),
    elVerlauf: elVerlaufFixture(),
  });
  rendereAbschnittNachlass(
    dokument,
    behaelter,
    [{ wege: ['erbfall'], beteiligung: ergebnis }],
  );
  const section = behaelter.kinder.find(
    (kind) => kind.id === 'ergebnis-nachlass',
  );
  assert.ok(section, 'Nachlass-Abschnitt fehlt');
  const titel = section.kinder.find((kind) => kind.tagName === 'h3');
  assert.equal(titel?.textContent, '1 · Nachlass');
  const text = normalisiere(sammleTexte(behaelter).join(' · '));
  assert.ok(
    text.includes(
      '1 · Nachlass · Position · Erbfall · Vermögensstand am Erbfall (flüssig) · 10 000 CHF · Haus netto im Nachlass · 600 000 CHF · Nachlass · 610 000 CHF',
    ),
    `Nachlass-Abschnitt unerwartet: ${text}`,
  );
  // Keine zentrale Berechnungs-Zeile — die Werte stehen als Tabellenzeilen.
  assert.equal(text.includes('Berechnung:'), false);
  // Die Beteiligungstabelle zeigt den Nachlass nicht mehr (nur der
  // Rückerstattungs-Grund erwähnt ihn textlich).
  const beteiligungsText = (() => {
    const dok = fakeDokument();
    const beh = dok.createElement('section');
    rendereAbschnittBeteiligung(dok, beh, [
      { wege: ['erbfall'], beteiligung: ergebnis },
    ]);
    return sammleTexte(beh).join(' · ');
  })();
  assert.equal(beteiligungsText.includes('Nachlass · 610 000 CHF'), false);
});

// T7.11 — Tooltips je Position der Beteiligungstabelle (Nutzerwunsch):
// jeder Zeilenkopf trägt Glossar-Definition oder knappe Erklärung.
test('T7.11: Beteiligungstabelle — Tooltip an jeder Position', () => {
  const dokument = fakeDokument();
  const behaelter = dokument.createElement('section');
  const ergebnis = berechneBeteiligung({
    eingabe: eingabe({ weg: 'erbfall', uebertragungJahr: 2031 }),
    bundModell: bundFixture(),
    elVerlauf: elVerlaufFixture(),
  });
  rendereAbschnittBeteiligung(dokument, behaelter, [
    { wege: ['erbfall'], beteiligung: ergebnis },
  ]);
  const section = behaelter.kinder.find(
    (kind) => kind.id === 'ergebnis-beteiligung',
  );
  const tabelle = section.kinder.find((kind) => kind.tagName === 'table');
  // Die Beteiligungstabelle hat keinen tbody — die Zeilen hängen direkt
  // an der Tabelle (Zeile 1: Kopf).
  const positionen = tabelle.kinder
    .filter((kind) => kind.tagName === 'tr')
    .map((zeile) => [zeile.kinder[0].textContent, zeile.kinder[0].title]);
  // Bemessung-Spalte: letzte Zelle jeder Zeile, für alle Weg-Gruppen gleich.
  for (const zeile of tabelle.kinder.filter((kind) => kind.tagName === 'tr')) {
    const bemessung = zeile.kinder.at(-1);
    assert.equal(bemessung.className, 'bemessung-beteiligung');
    assert.ok(
      typeof bemessung.textContent === 'string' &&
        bemessung.textContent.trim().length > 0,
      `Position «${zeile.kinder[0].textContent}» ohne Bemessung`,
    );
  }
  assert.match(
    tabelle.kinder.find((kind) => kind.tagName === 'thead').kinder[0]
      .kinder.at(-1).textContent,
    /Bemessung/,
  );
  assert.equal(positionen.length, 5);
  for (const [label, tooltip] of positionen) {
    assert.ok(
      typeof tooltip === 'string' && tooltip.trim().length > 0,
      `Position «${label}» ohne Tooltip`,
    );
  }
  assert.match(positionen[0][1], /Prognosezeitraum/);
  assert.match(positionen[1][1], /Bemessungsgrundlage/);
  assert.match(positionen[2][1], /Art\. 16a\/16b ELG/);
  assert.match(positionen[3][1], /Mindesterbteil/);
  assert.match(positionen[4][1], /SKOS-Richtlinien/);
});
