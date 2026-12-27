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
import { QUELLEN_REFERENZEN } from '../public/src/ui/quellen-referenzen.js';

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

function eingabe({
  kanton = 'ZH',
  weg = 'erbfall',
  uebertragungJahr = 2031,
  heimJahr = 2028,
  prognosejahre = 5,
  uebrigesReinvermoegenChf = 10000,
  verkehrswertChf = 800000,
  hypothekChf = 200000,
  gegenleistungChf = 0,
  kind = {},
} = {}) {
  return {
    kanton,
    liegenschaft: {
      verkehrswertChf,
      steuerwertChf: 500000,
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
  hausEigentuemer = true,
  vermoegensstaende = null,
  selbstdefizite = null,
  restdefizite = null,
  liegenschaftswerte = null,
} = {}) {
  const reihe = betraege.map((wert, index) => {
    const stand = vermoegensstaende?.[index];
    const selbstdefizit = selbstdefizite?.[index] ?? 0;
    const restdefizit = restdefizite?.[index] ?? 0;
    const liegenschaftswert = liegenschaftswerte?.[index] ?? 0;
    return {
      jahr: vonJahr + index,
      hausEigentuemer,
      ...(stand
        ? {
            vermoegensstandAnfang: {
              wert: stand.anfang,
              quelle: 'Testquelle Vermögensstand',
              stand: '2026-12-16',
            },
            vermoegensstandEnde: {
              wert: stand.ende,
              quelle: 'Testquelle Vermögensstand',
              stand: '2026-12-16',
            },
          }
        : {}),
      selbstdefizit: {
        wert: selbstdefizit,
        quelle: 'Testquelle Selbstdefizit',
        stand: '2026-12-16',
      },
      restdefizit: {
        wert: restdefizit,
        quelle: 'Testquelle Restdefizit',
        stand: '2026-12-16',
      },
      liegenschaftswertEnde: {
        wert: liegenschaftswert,
        quelle: 'Testquelle Liegenschaftswert',
        stand: '2026-12-16',
      },
      elAnspruch: {
        wert,
        quelle: 'Testquelle EL-Anspruch',
        stand: '2026-12-16',
      },
    };
  });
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

// T7.5 — Sozialhilfe-Rückgriff auf den Nachlass begrenzt (SHG BE Art. 42 / SHG ZH § 28).
test('T7.5: Sozialhilfe-Rückgriff 350 000 unter Nachlass 610 000 → 350 000; 700 000 auf Nachlass 610 000 begrenzt; Pflichtteil ½ × 610 000 = 305 000 bleibt berechnet (Art. 470/471 ZGB)', () => {
  const ergebnis = berechneBeteiligung({
    eingabe: eingabe({ weg: 'erbfall', uebertragungJahr: 2031 }),
    bundModell: bundFixture(),
    elVerlauf: elVerlaufFixture(),
    sozialhilfeRueckgriffChf: 350000,
  });

  assert.equal(ergebnis.pflichtteil.wert, 305000);
  assert.match(ergebnis.pflichtteil.quelle, /Art\. 470\/471 ZGB/);
  assert.equal(ergebnis.sozialhilfeRueckgriff.wert, 350000);
  assert.equal(ergebnis.sozialhilfeRueckgriff.gefordert, 350000);
  assert.equal(ergebnis.sozialhilfeRueckgriff.begrenzt, false);
  assert.match(ergebnis.sozialhilfeRueckgriff.quelle, /SHG BE Art\. 42/);
  assert.match(ergebnis.sozialhilfeRueckgriff.hinweis, /Nachlass/);

  const begrenzt = berechneBeteiligung({
    eingabe: eingabe({ weg: 'erbfall', uebertragungJahr: 2031 }),
    bundModell: bundFixture(),
    elVerlauf: elVerlaufFixture(),
    sozialhilfeRueckgriffChf: 700000,
  });
  assert.equal(begrenzt.sozialhilfeRueckgriff.wert, 610000);
  assert.equal(begrenzt.sozialhilfeRueckgriff.gefordert, 700000);
  assert.equal(begrenzt.sozialhilfeRueckgriff.begrenzt, true);
  assert.equal(begrenzt.sozialhilfeRueckgriff.grenze, 610000);
  assert.match(begrenzt.sozialhilfeRueckgriff.hinweis, /Nachlass/);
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
  // Nutzerentscheidung: Kumuliert-, Rückerstattungs- und Begründungs-Texte
  // entfernt; der Nachlass steht im Nachlass-Abschnitt.
  assert.ok(
    text.includes('Nachlass · 610 000 CHF'),
    `Nachlass fehlt im Ergebnisabschnitt: ${text}`,
  );
  assert.doesNotMatch(text, /Kumulierte EL-Bezüge/);
  assert.doesNotMatch(text, /EL-Rückerstattung durch Erben/);
  assert.doesNotMatch(text, /Keine EL-Rückerstattung/);
});

// T7.10 — Nachlass-Abschnitt (Kennzahl 1): Tabelle mit Quelle-Spalte; jede
// Quelle referenziert nur Einträge der Quellen-Seite.
test('T7.10: Nachlass-Abschnitt — Tabelle mit Quelle-Spalte, Quellen nur von der Quellen-Seite', async () => {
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
  const tabelle = section.kinder.find((kind) => kind.tagName === 'table');
  assert.ok(tabelle, 'Nachlass-Tabelle fehlt');
  const kopf = tabelle.kinder.find((kind) => kind.tagName === 'thead');
  const kopfTexte = kopf.kinder[0].kinder.map((zelle) => zelle.textContent);
  assert.equal(kopfTexte[0], 'Position');
  assert.equal(kopfTexte.at(-1), 'Quelle');

  const quellenHtml = await readFile(path.join(ROOT, 'public', 'quellen.html'), 'utf8');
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
  assert.ok(quellenEintraege.size > 0, 'keine Quellen-Einträge gefunden');
  assert.deepEqual(
    QUELLEN_REFERENZEN,
    Object.fromEntries(quellenEintraege),
    'Tooltip-Daten weichen von der Quellen-Seite ab',
  );

  const zeilen = tabelle.kinder.filter((kind) => kind.tagName === 'tr');
  assert.ok(zeilen.length > 0, 'keine Nachlass-Zeilen');
  for (const zeile of zeilen) {
    assert.equal(
      zeile.kinder.length,
      kopfTexte.length,
      `Zeilenzellenzahl weicht vom Kopf ab: ${zeile.kinder.length}`,
    );
    const quelleZelle = zeile.kinder.at(-1);
    const quelle = quelleZelle.textContent.trim();
    assert.ok(quelle.length > 0, 'leere Quelle-Zelle');
    for (const referenz of quelle.split(';').map((teil) => teil.trim())) {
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

  // Die Beteiligungstabelle zeigt den Nachlass nicht mehr.
  const dok = fakeDokument();
  const beh = dok.createElement('section');
  rendereAbschnittBeteiligung(dok, beh, [
    { wege: ['erbfall'], beteiligung: ergebnis },
  ]);
  const beteiligungSection = beh.kinder.find(
    (kind) => kind.id === 'ergebnis-beteiligung',
  );
  const beteiligungTabelle = beteiligungSection.kinder.find(
    (kind) => kind.tagName === 'table',
  );
  const beteiligungZeilen = beteiligungTabelle.kinder.filter(
    (kind) => kind.tagName === 'tr',
  );
  for (const zeile of beteiligungZeilen) {
    assert.notEqual(zeile.kinder[0].textContent, 'Nachlass');
  }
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
  // Quelle-Spalte: letzte Zelle jeder Zeile, für alle Weg-Gruppen gleich.
  for (const zeile of tabelle.kinder.filter((kind) => kind.tagName === 'tr')) {
    const quelle = zeile.kinder.at(-1);
    assert.ok(
      typeof quelle.textContent === 'string' &&
        quelle.textContent.trim().length > 0,
      `Position «${zeile.kinder[0].textContent}» ohne Quelle`,
    );
    if (quelle.textContent.trim() !== '—') {
      assert.match(quelle.title ?? '', /Quelltext/);
      assert.match(quelle.title ?? '', /Vollzug/);
    }
  }
  assert.equal(
    tabelle.kinder
      .find((kind) => kind.tagName === 'thead')
      .kinder[0].kinder.at(-1).textContent,
    'Quelle',
  );
  assert.equal(positionen.length, 3);
  for (const [label, tooltip] of positionen) {
    assert.ok(
      typeof tooltip === 'string' && tooltip.trim().length > 0,
      `Position «${label}» ohne Tooltip`,
    );
  }
});

// T7.12 — Verwandtenunterstützung und Sozialhilfe je Heimjahr nach
// SKOS-Richtlinien D.4.3 (E12): subsidiär nur bei Notlage (Restdefizit nach
// Verbrauch des Vermögens), höchstens ½ × (Einkommen + Vermögensverzehr −
// Pauschale); das verschenkte Haus zählt zum Vermögen des Kindes; den Rest
// des Restdefizits trägt die Sozialhilfe (Annahme); Summe in der Beteiligung.
test('T7.12: Verwandtenunterstützung — subsidiär nur bei ungedecktem Bedarf, ½ × (Einkommen + Vermögensverzehr − Pauschale), Haus zählt zum Vermögen des Kindes; Rest Sozialhilfe', () => {
  const kind = {
    einkommenChfJahr: 150000,
    vermoegenChf: 300000,
    alter: 50,
    haushalt: 'alleinstehend',
    kinderImHaushalt: 0,
  };
  const elRows = { betraege: [61660, 61660, 61660, 61660] };

  // Erbfall: Elternteil hat noch Vermögen (Vermögensstand und/oder Haus) →
  // keine Verwandtenunterstützung, obwohl das Kind in günstigen Verhältnissen
  // lebt und ein Selbstdefizit anfällt.
  const erbfall = berechneBeteiligung({
    eingabe: eingabe({ weg: 'erbfall', kind }),
    bundModell: bundFixture(),
    elVerlauf: elVerlaufFixture({
      ...elRows,
      hausEigentuemer: true,
      vermoegensstaende: [
        { anfang: 610000, ende: 605000 },
        { anfang: 605000, ende: 600000 },
        { anfang: 600000, ende: 595000 },
        { anfang: 595000, ende: 590000 },
      ],
      selbstdefizite: [4544.8, 4544.8, 4544.8, 4544.8],
    }),
  });
  assert.equal(erbfall.verwandtenunterstuetzungReihe.length, 4);
  for (const eintrag of erbfall.verwandtenunterstuetzungReihe) {
    assert.equal(eintrag.wert, 0);
    assert.match(eintrag.quelle, /kein Bedarf/);
    assert.ok(eintrag.stand);
  }
  assert.equal(erbfall.verwandtenunterstuetzung.wert, 0);

  // Flüssiger Vermögensstand 0, aber Liegenschaft des Elternteils vorhanden:
  // ebenfalls kein Bedarf (Vermögen nicht null).
  const mitHaus = berechneBeteiligung({
    eingabe: eingabe({ weg: 'erbfall', kind }),
    bundModell: bundFixture(),
    elVerlauf: elVerlaufFixture({
      ...elRows,
      hausEigentuemer: true,
      vermoegensstaende: [
        { anfang: 5000, ende: 0 },
        { anfang: 0, ende: 0 },
        { anfang: 0, ende: 0 },
        { anfang: 0, ende: 0 },
      ],
      selbstdefizite: [4544.8, 4544.8, 4544.8, 4544.8],
      liegenschaftswerte: [600000, 595000, 590000, 585000],
    }),
  });
  assert.equal(mitHaus.verwandtenunterstuetzung.wert, 0);

  // Schenkung mit Bedarf: Vermögen des Elternteils 0 und Selbstdefizit
  // 4 544.8 > 0; Haus netto 600 000 zählt zum Vermögen des Kindes;
  // (900 000 − 250 000) × 1/40 = 16 250; ½ × (150 000 + 16 250 − 120 000) = 23 125.
  // Bedarf = Restdefizit (ungedeckter Teil des Selbstdefizits nach Verbrauch
  // des Vermögens): 4 089.6, dann je 4 544.8; Summe 13 179.2. Der SKOS-Beitrag
  // deckt den Bedarf → keine Sozialhilfe.
  const schenkung = berechneBeteiligung({
    eingabe: eingabe({ weg: 'schenkung', kind }),
    bundModell: bundFixture(),
    elVerlauf: elVerlaufFixture({
      ...elRows,
      hausEigentuemer: false,
      vermoegensstaende: [
        { anfang: 5000, ende: 455.2 },
        { anfang: 455.2, ende: 0 },
        { anfang: 0, ende: 0 },
        { anfang: 0, ende: 0 },
      ],
      selbstdefizite: [4544.8, 4544.8, 4544.8, 4544.8],
      restdefizite: [0, 4089.6, 4544.8, 4544.8],
    }),
  });
  const schenkungWerte = schenkung.verwandtenunterstuetzungReihe.map(
    (eintrag) => eintrag.wert,
  );
  [0, 4089.6, 4544.8, 4544.8].forEach((erwartet, index) => {
    assert.ok(
      Math.abs(schenkungWerte[index] - erwartet) < 1e-6,
      `Jahr ${index + 1}: ${schenkungWerte[index]} ≠ ${erwartet}`,
    );
  });
  for (const eintrag of schenkung.verwandtenunterstuetzungReihe) {
    assert.equal(eintrag.skosBeitragChfJahr, 23125);
    assert.equal(eintrag.hausImKindesvermoegenChf, 600000);
    assert.match(
      eintrag.quelle,
      /SKOS-Richtlinien D\.4\.3|kein Bedarf/,
    );
  }
  assert.equal(schenkung.verwandtenunterstuetzungReihe[0].bedarfChf, 0);
  assert.equal(schenkung.verwandtenunterstuetzungReihe[1].bedarfChf, 4089.6);
  assert.ok(
    Math.abs(schenkung.verwandtenunterstuetzung.wert - 13179.2) < 1e-6,
  );
  assert.match(schenkung.verwandtenunterstuetzung.quelle, /SKOS-Richtlinien D\.4\.3/);
  for (const eintrag of schenkung.sozialhilfeReihe) {
    assert.equal(eintrag.wert, 0);
    assert.match(eintrag.quelle, /Keine Sozialhilfe/);
    assert.ok(eintrag.stand);
  }

  // Geringere Leistungsfähigkeit des Kindes (Einkommen 115 000): Haus netto
  // 600 000 zählt zum Vermögen des Kindes, Verzehr (600 000 − 250 000)/40 =
  // 8 750; SKOS-Beitrag ½ × (115 000 + 8 750 − 120 000) = 1 875. Die
  // Sozialhilfe trägt den Rest des Restdefizits. Im Übergangsjahr 2029 wird
  // zuerst das Restvermögen von 455.2 verbraucht (Restdefizit 4 089.6):
  // 4 544.8 − 455.2 − 1 875 = 2 214.6.
  const knapp = berechneBeteiligung({
    eingabe: eingabe({
      weg: 'schenkung',
      kind: {
        einkommenChfJahr: 115000,
        vermoegenChf: 0,
        alter: 50,
        haushalt: 'alleinstehend',
        kinderImHaushalt: 0,
      },
    }),
    bundModell: bundFixture(),
    elVerlauf: elVerlaufFixture({
      betraege: [0, 0, 0, 0],
      hausEigentuemer: false,
      vermoegensstaende: [
        { anfang: 5000, ende: 455.2 },
        { anfang: 455.2, ende: 0 },
        { anfang: 0, ende: 0 },
        { anfang: 0, ende: 0 },
      ],
      selbstdefizite: [4544.8, 4544.8, 4544.8, 4544.8],
      restdefizite: [0, 4089.6, 4544.8, 4544.8],
    }),
  });
  const knappVus = knapp.verwandtenunterstuetzungReihe.map((e) => e.wert);
  const knappSozialhilfe = knapp.sozialhilfeReihe.map((e) => e.wert);
  [0, 1875, 1875, 1875].forEach((erwartet, index) => {
    assert.ok(
      Math.abs(knappVus[index] - erwartet) < 1e-6,
      `Jahr ${index + 1}: Verwandtenunterstützung ${knappVus[index]} ≠ ${erwartet}`,
    );
  });
  [0, 2214.6, 2669.8, 2669.8].forEach((erwartet, index) => {
    assert.ok(
      Math.abs(knappSozialhilfe[index] - erwartet) < 1e-6,
      `Jahr ${index + 1}: Sozialhilfe ${knappSozialhilfe[index]} ≠ ${erwartet}`,
    );
  });
  assert.ok(
    Math.abs(knapp.sozialhilfeReihe[1].vermoegensverbrauchChfJahr - 455.2) < 1e-6,
  );
  assert.equal(knapp.sozialhilfeReihe[1].bedarfChf, 4089.6);
  assert.equal(knapp.sozialhilfeReihe[1].verwandtenunterstuetzungChfJahr, 1875);
  assert.match(knapp.sozialhilfeReihe[1].quelle, /Vermögensverbrauch/);
  assert.match(knapp.sozialhilfeReihe[2].quelle, /Sozialhilfe: Selbstdefizit/);

  // Bedarf grösser als der SKOS-Beitrag: auf den SKOS-Beitrag begrenzt;
  // der Rest ist Sozialhilfe (100 000 − 23 125 = 76 875).
  const hoherBedarf = berechneBeteiligung({
    eingabe: eingabe({ weg: 'schenkung', kind }),
    bundModell: bundFixture(),
    elVerlauf: elVerlaufFixture({
      betraege: [61660],
      hausEigentuemer: false,
      vermoegensstaende: [{ anfang: 0, ende: 0 }],
      selbstdefizite: [100000],
      restdefizite: [100000],
    }),
  });
  assert.equal(hoherBedarf.verwandtenunterstuetzungReihe[0].bedarfChf, 100000);
  assert.equal(hoherBedarf.verwandtenunterstuetzungReihe[0].wert, 23125);
  assert.equal(hoherBedarf.sozialhilfeReihe[0].wert, 76875);

  // Vor der Übertragung (Elternteil noch Eigentümer) zählt das Haus nicht
  // beim Kind: 2028 ohne Haus (15 625), ab 2029 mit Haus (23 125).
  const voruebertragungVerlauf = elVerlaufFixture({
    ...elRows,
    hausEigentuemer: false,
    vermoegensstaende: [
      { anfang: 0, ende: 0 },
      { anfang: 0, ende: 0 },
      { anfang: 0, ende: 0 },
      { anfang: 0, ende: 0 },
    ],
    selbstdefizite: [100000, 100000, 100000, 100000],
    restdefizite: [100000, 100000, 100000, 100000],
  });
  voruebertragungVerlauf.reihe[0].hausEigentuemer = true;
  const voruebertragung = berechneBeteiligung({
    eingabe: eingabe({ weg: 'schenkung', kind }),
    bundModell: bundFixture(),
    elVerlauf: voruebertragungVerlauf,
  });
  assert.equal(voruebertragung.verwandtenunterstuetzungReihe[0].wert, 15625);
  assert.equal(voruebertragung.verwandtenunterstuetzungReihe[0].hausImKindesvermoegenChf, 0);
  assert.equal(voruebertragung.verwandtenunterstuetzungReihe[1].wert, 23125);
  assert.equal(
    voruebertragung.verwandtenunterstuetzung.wert,
    15625 + 3 * 23125,
  );

  // Verheiratet + 1 Kind: Freibetrag 540 000, Pauschale 200 400, Quote 1/60
  // (Alter 30): Verzehr (600 000 − 540 000)/60 = 1 000;
  // ½ × (250 000 + 1 000 − 200 400) = 25 300; Bedarf 100 000 → voller Betrag;
  // Rest 74 700 ist Sozialhilfe.
  const familie = berechneBeteiligung({
    eingabe: eingabe({
      weg: 'erbfall',
      kind: {
        einkommenChfJahr: 250000,
        vermoegenChf: 600000,
        alter: 30,
        haushalt: 'verheiratet',
        kinderImHaushalt: 1,
      },
    }),
    bundModell: bundFixture(),
    elVerlauf: elVerlaufFixture({
      betraege: [61660],
      hausEigentuemer: true,
      vermoegensstaende: [{ anfang: 0, ende: 0 }],
      selbstdefizite: [100000],
      restdefizite: [100000],
    }),
  });
  assert.equal(familie.verwandtenunterstuetzungReihe[0].wert, 25300);
  assert.equal(familie.sozialhilfeReihe[0].wert, 74700);

  // Position in der Beteiligungstabelle zeigt die Summe.
  const text = rendereInFakeDom(schenkung);
  assert.ok(
    text.includes('Verwandtenunterstützung (Summe) · 13 179 CHF'),
    `Summe Verwandtenunterstützung fehlt in der Beteiligung: ${text}`,
  );
});
