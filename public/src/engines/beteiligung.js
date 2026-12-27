// public/src/engines/beteiligung.js — Beteiligung des Kindes und
// Erbfall-Mechanismen (FR-014, E7, E2; design.md §5/§10). DOM-frei und in Node
// importierbar.
//
// Rechtskern:
// - Art. 16a/16b ELG (SR 831.30): EL-Rückerstattung durch Erben aus den
//   EL-Bezügen der letzten 10 Jahre vor dem Tod, höchstens aus dem Nachlass,
//   der CHF 40 000 übersteigt (Nachlass ≤ CHF 40 000 → 0). Die Konstanten kommen
//   aus `bund.json` (`elRueckerstattung`), nicht aus dem Code.
// - Erbfall: Nachlass = Verkehrswert − Hypothek + Vermögensstand am Ende der
//   EL-Reihe (E10: Startstand bei Heimeintritt, je Jahr um Verzehr bzw.
//   Selbstdefizit reduziert); lebzeitige Wege: Nachlass = Vermögensstand ohne
//   Haus. EL-Bezüge im Erbfall enden mit dem Todesjahr (design.md §5).
// - Art. 470/471 ZGB: Pflichtteil des einzigen Kindes in der V1-Konstellation
//   (verwitwet, E2) = ½ des gesetzlichen Erbanspruchs; er begrenzt den
//   Sozialhilfe-Rückgriff (SKOS-Hinweis).
// - Hinweise ohne numerische Wirkung: rückzahlbare Vorschüsse (Art. 22 ELV,
//   generisch), Pfandeinbehalt (generisch, E7), Verwandtenunterstützung
//   (Art. 328 ZGB), Erbvorbezug (Art. 626/627 ZGB).
//
// Jeder Ergebniswert trägt `{ wert, quelle, stand }`; ungerundet gerechnet,
// gerundet wird erst in der Anzeige (C-004).

import {
  istZahl,
  pruefeParameter,
  spaetesterStand,
  verlangeText,
  verlangeZahl,
  wertMitProvenance,
} from '../parameter.js';

function liesElReihe(elVerlauf) {
  const reihe = Array.isArray(elVerlauf) ? elVerlauf : elVerlauf?.reihe;
  if (!Array.isArray(reihe)) {
    throw new TypeError('elVerlauf.reihe fehlt');
  }
  return reihe.map((eintrag, index) => {
    if (!eintrag || typeof eintrag !== 'object') {
      throw new TypeError(`elVerlauf.reihe[${index}] muss ein Objekt sein`);
    }
    if (!Number.isInteger(eintrag.jahr)) {
      throw new Error(`elVerlauf.reihe[${index}].jahr fehlt oder ist keine Jahreszahl`);
    }
    const elAnspruch = eintrag.elAnspruch;
    if (!elAnspruch || typeof elAnspruch !== 'object') {
      throw new Error(`elVerlauf.reihe[${index}].elAnspruch fehlt`);
    }
    return {
      jahr: eintrag.jahr,
      wert: verlangeZahl(
        elAnspruch.wert,
        `elVerlauf.reihe[${index}].elAnspruch.wert`,
      ),
      quelle: verlangeText(
        elAnspruch.quelle,
        `elVerlauf.reihe[${index}].elAnspruch.quelle`,
      ),
      stand: verlangeText(
        elAnspruch.stand,
        `elVerlauf.reihe[${index}].elAnspruch.stand`,
      ),
    };
  });
}

function summe(zeilen) {
  return zeilen.reduce((gesamt, zeile) => gesamt + zeile.wert, 0);
}

/**
 * Berechnet die Beteiligung des Kindes und die Erbfall-Mechanismen für einen
 * Übertragungsweg.
 *
 * @param {object} argumente
 * @param {object} argumente.eingabe Normalisierte Eingabe (§4.1)
 * @param {object} argumente.bundModell Geladenes Bundesmodell (inkl. `elRueckerstattung`)
 * @param {object|object[]} argumente.elVerlauf EL-Verlauf aus `berechneEL` (#6):
 *   `{ reihe: [{ jahr, elAnspruch: { wert, quelle, stand } }] }`
 * @param {number} [argumente.vermoegensstandChf] Vermögensstand am Ende der
 *   EL-Reihe (Default: `finanz.uebrigesReinvermoegenChf`, E10)
 * @param {number} [argumente.sozialhilfeRueckgriffChf] Geforderter
 *   Sozialhilfe-Rückgriff (Fixture/Annahme; wird auf den Pflichtteil begrenzt)
 * @returns {object} Ergebnis mit Provenance je Wert und Hinweis-Bausteinen
 */
export function berechneBeteiligung({
  eingabe,
  bundModell,
  elVerlauf,
  vermoegensstandChf,
  liegenschaftswertChf,
  sozialhilfeRueckgriffChf = 0,
} = {}) {
  if (!eingabe || typeof eingabe !== 'object') {
    throw new TypeError('eingabe muss ein Objekt sein');
  }
  if (!bundModell || typeof bundModell !== 'object') {
    throw new TypeError('bundModell muss ein Objekt sein');
  }
  const parameter = bundModell.parameter ?? {};
  const rueckParam = pruefeParameter(
    parameter.elRueckerstattung,
    'elRueckerstattung',
  );
  const jahre = verlangeZahl(rueckParam.jahre, 'elRueckerstattung.jahre');
  if (!Number.isInteger(jahre) || jahre < 1) {
    throw new Error('elRueckerstattung.jahre muss eine positive ganze Zahl sein');
  }
  const freibetrag = verlangeZahl(
    rueckParam.nachlassFreibetragChf,
    'elRueckerstattung.nachlassFreibetragChf',
  );
  if (freibetrag < 0) {
    throw new Error('elRueckerstattung.nachlassFreibetragChf darf nicht negativ sein');
  }
  const stichtag = verlangeText(bundModell.stichtag, 'bundModell.stichtag');

  const weg = eingabe.weg;
  if (!['erbfall', 'schenkung', 'gemischte-schenkung'].includes(weg)) {
    throw new Error(`Unbekannter Übertragungsweg «${weg}»`);
  }
  const uebrigesReinvermoegen = verlangeZahl(
    eingabe.finanz?.uebrigesReinvermoegenChf,
    'finanz.uebrigesReinvermoegenChf',
  );
  let vermoegensstand = uebrigesReinvermoegen;
  if (vermoegensstandChf !== undefined && vermoegensstandChf !== null) {
    if (!istZahl(vermoegensstandChf)) {
      throw new Error('vermoegensstandChf muss eine Zahl sein');
    }
    // D6: negativ zulässig — Schulden aus unbezahlten Heimkosten mindern
    // den Nachlass (Art. 17 Abs. 1 ELV).
    vermoegensstand = vermoegensstandChf;
  }  const verkehrswert = istZahl(eingabe.liegenschaft?.verkehrswertChf)
    ? eingabe.liegenschaft.verkehrswertChf
    : 0;
  const hypothek = istZahl(eingabe.liegenschaft?.hypothekChf)
    ? eingabe.liegenschaft.hypothekChf
    : 0;
  if (
    !istZahl(sozialhilfeRueckgriffChf) ||
    sozialhilfeRueckgriffChf < 0
  ) {
    throw new Error('sozialhilfeRueckgriffChf muss eine nicht-negative Zahl sein');
  }

  const zeilen = liesElReihe(elVerlauf).sort((a, b) => a.jahr - b.jahr);
  const todJahr = eingabe.erbfall?.jahr;

  let bezugsZeilen;
  let letzteJahreZeilen;
  let elBezuegeQuelle;
  if (weg === 'erbfall') {
    if (!Number.isInteger(todJahr)) {
      throw new Error('erbfall.jahr (Todesjahr) fehlt oder ist keine Jahreszahl');
    }
    // design.md §5: das Todesjahr beendet die EL-Reihe des Erblassers.
    bezugsZeilen = zeilen.filter((zeile) => zeile.jahr < todJahr);
    letzteJahreZeilen = bezugsZeilen.filter(
      (zeile) => zeile.jahr >= todJahr - jahre,
    );
    elBezuegeQuelle =
      `Summe EL-Anspruch bis zum Todesjahr ${todJahr} (Erbfall; EL endet im Todesjahr, design.md §5)`;
  } else {
    bezugsZeilen = zeilen;
    // Bei lebzeitiger Übertragung ist kein Todesjahr erfasst; Bezugsende ist
    // das Ende des EL-Verlaufs (Jahresraster).
    const letztesJahr =
      zeilen.length > 0
        ? zeilen.at(-1).jahr
        : Number.isInteger(eingabe.heimEintritt?.jahr)
          ? eingabe.heimEintritt.jahr - 1
          : 0;
    const bezugsEnde = letztesJahr + 1;
    letzteJahreZeilen = zeilen.filter(
      (zeile) => zeile.jahr >= bezugsEnde - jahre,
    );
    elBezuegeQuelle =
      'Summe EL-Anspruch über den Prognosezeitraum (FR-013/FR-014)';
  }

  const elBezuegeWert = summe(bezugsZeilen);
  const elLetzteJahreWert = summe(letzteJahreZeilen);
  const elBezuegeStand =
    bezugsZeilen.length > 0
      ? spaetesterStand(bezugsZeilen.map((zeile) => zeile.stand))
      : stichtag;
  const elLetzteJahreStand =
    letzteJahreZeilen.length > 0
      ? spaetesterStand(letzteJahreZeilen.map((zeile) => zeile.stand))
      : stichtag;

  // Quelle-Text mit den tatsächlichen Zahlen (für Zell-Tooltip,
  // Zeilenkopf-Tooltip und Berechnungsblock); Anzeige rundet (C-004).
  // Die Nachlass-Komponenten (Vermögensstand, Haus netto) werden als
  // eigene Ergebniswerte mitgeliefert — der Nachlass-Abschnitt zeigt
  // die Berechnung je Zeile. D5: wurde die Liegenschaft verwertet, zählt
  // nur der verbleibende Wert (Durchreichung liegenschaftswertChf).
  const hausNetto = Math.max(0, verkehrswert - hypothek);
  const hausImNachlassWert = istZahl(liegenschaftswertChf)
    ? Math.max(0, liegenschaftswertChf)
    : hausNetto;
  // D6: negative Schulden mindern den Nachlass; bleibt er unter 0, ist er
  // aufgebraucht (Nachlassinsolvenz — das Kind erhält nichts), angezeigt 0.
  const schuldenZusatz =
    vermoegensstand < 0
      ? ` − Schulden ${Math.round(-vermoegensstand)} (D6: unbezahlte Heimkosten)`
      : '';
  let nachlassWert;
  let nachlassQuelle;
  if (weg === 'erbfall') {
    nachlassWert = Math.max(0, hausImNachlassWert + vermoegensstand);
    nachlassQuelle =
      (hausImNachlassWert === hausNetto
        ? `Nachlass Erbfall: Haus netto ${Math.round(hausNetto)} ` +
          `(Verkehrswert ${Math.round(verkehrswert)} − Hypothek ` +
          `${Math.round(hypothek)})`
        : `Nachlass Erbfall: Liegenschaft nach Verwertung ` +
          `${Math.round(hausImNachlassWert)} (ursprünglich Haus netto ` +
          `${Math.round(hausNetto)}; D5)`) +
      ` + Vermögensstand ${Math.round(vermoegensstand)}${schuldenZusatz} ` +
      '(FR-014; E10)';
  } else {
    nachlassWert = Math.max(0, vermoegensstand);
    nachlassQuelle =
      `Nachlass lebzeitige Übertragung: Vermögensstand ` +
      `${Math.round(vermoegensstand)}${schuldenZusatz} ohne Haus (FR-014; E10)`;
  }
  const nachlass = wertMitProvenance(nachlassWert, nachlassQuelle, stichtag);

  const bemessungsNachlass = Math.max(0, nachlassWert - freibetrag);
  const rueckerstattungWert = Math.min(
    elLetzteJahreWert,
    bemessungsNachlass,
  );
  let begruendung;
  if (nachlassWert <= freibetrag) {
    begruendung =
      `Keine EL-Rückerstattung: Der Nachlass von CHF ${nachlassWert} übersteigt ` +
      `den Freibetrag von CHF ${freibetrag} nicht (Art. 16a Abs. 1 ELG).`;
  } else if (elLetzteJahreWert === 0) {
    begruendung =
      `Keine EL-Rückerstattung: keine EL-Bezüge der letzten ${jahre} Jahre ` +
      'vor dem Tod (Art. 16a/16b ELG).';
  } else {
    begruendung =
      `EL-Rückerstattung durch Erben: min(EL der letzten ${jahre} Jahre ` +
      `${elLetzteJahreWert}, Nachlass über CHF ${freibetrag} ` +
      `${bemessungsNachlass}) (Art. 16a/16b ELG).`;
  }
  const rueckerstattung = wertMitProvenance(
    rueckerstattungWert,
    rueckParam.quelle,
    rueckParam.stand,
    {
      begruendung,
      jahre,
      freibetrag,
      elLetzteJahre: elLetzteJahreWert,
      bemessungsNachlass,
    },
  );

  // Art. 470/471 ZGB, E2: einziges direktes Kind, verwitwet → gesetzlicher
  // Erbanspruch = Nachlass; Pflichtteil = ½.
  const pflichtteilWert = nachlassWert / 2;
  const pflichtteil = wertMitProvenance(
    pflichtteilWert,
    'Art. 470/471 ZGB (Rev. 1.1.2023): Pflichtteil des Kindes = Hälfte des gesetzlichen Erbanspruchs; E2 verwitwet, einziges direktes Kind',
    stichtag,
  );

  const sozialhilfeWert = Math.min(sozialhilfeRueckgriffChf, pflichtteilWert);
  const sozialhilfeBegrenzt = sozialhilfeRueckgriffChf > pflichtteilWert;
  const sozialhilfeRueckgriff = wertMitProvenance(
    sozialhilfeWert,
    'SKOS: Sozialhilfe-Rückgriff kantonal, in der Praxis meist auf den Pflichtteil begrenzt (Art. 470/471 ZGB)',
    stichtag,
    {
      gefordert: sozialhilfeRueckgriffChf,
      begrenzt: sozialhilfeBegrenzt,
      grenze: pflichtteilWert,
      hinweis: sozialhilfeBegrenzt
        ? 'Sozialhilfe-Rückgriff auf den Pflichtteil begrenzt (SKOS-Hinweis).'
        : 'Sozialhilfe-Rückgriff höchstens bis zum Pflichtteil (SKOS-Hinweis).',
    },
  );

  const hinweise = [
    {
      regel: 'rueckzahlbare-vorschuesse',
      text:
        'Rückzahlbare Vorschüsse der EL-/Fürsorgestelle (generisch nach Bundesrecht, ' +
        'ohne kantonale Pfandbesonderheiten); Drittauszahlung ans Heim nach Art. 21c ELV.',
      quelle: 'Art. 22 ELV (SR 831.301) i.V.m. Art. 21c ELV; E7 generisch',
      stand: stichtag,
    },
    {
      regel: 'pfandeinbehalt',
      text:
        'Pfandeinbehalt generisch ausgewiesen (E7: nach Bundesrecht, ohne kantonale ' +
        'Pfandbesonderheiten); in V1 ohne numerische Wirkung.',
      quelle:
        'E7: generisch nach Bundesrecht, ohne kantonale Besonderheiten (Art. 441 Abs. 3 ZGB verworfen)',
      stand: stichtag,
    },
    {
      regel: 'verwandtenunterstuetzung',
      text:
        'Verwandtenunterstützung: Unterstützungspflicht der Verwandten in gerader Linie ' +
        '(Art. 328 ZGB) als Hinweis, ohne numerische Wirkung in V1.',
      quelle: 'Art. 328 ZGB',
      stand: stichtag,
    },
    {
      regel: 'erbvorbezug',
      text:
        'Erbvorbezug: lebzeitige Zuwendung an das Kind (Art. 626/627 ZGB); in der ' +
        'V1-Konstellation (verwitwet, einziges Kind, E2) ohne numerische Wirkung ' +
        'auf die Erbteilung (design.md §10).',
      quelle: 'Art. 626/627 ZGB',
      stand: stichtag,
    },
  ];

  return {
    weg,
    kanton: eingabe.kanton ?? null,
    elBezuege: wertMitProvenance(
      elBezuegeWert,
      elBezuegeQuelle,
      elBezuegeStand,
      { letzteJahre: jahre },
    ),
    elLetzteJahre: wertMitProvenance(
      elLetzteJahreWert,
      `Summe EL-Anspruch der letzten ${jahre} Jahre vor dem Tod (Art. 16a/16b ELG)`,
      elLetzteJahreStand,
      { jahre },
    ),
    vermoegensstand: wertMitProvenance(
      vermoegensstand,
      'Vermögensstand am Erbfall (flüssig; E10: Stand am Ende der Bewohner-Reihe, sonst übriges Reinvermögen)',
      stichtag,
    ),
    hausImNachlass: wertMitProvenance(
      weg === 'erbfall' ? hausImNachlassWert : 0,
      weg === 'erbfall'
        ? `Haus netto im Nachlass: Verkehrswert ${Math.round(verkehrswert)} − Hypothek ${Math.round(hypothek)}${hausImNachlassWert !== hausNetto ? `, nach Verwertung ${Math.round(hausImNachlassWert)} (D5)` : ''} (FR-014; E9)`
        : 'Kein Haus im Nachlass: bei lebzeitiger Übertragung gehört die Liegenschaft dem Kind (FR-014; E9)',
      stichtag,
    ),
    nachlass,
    rueckerstattung,
    pflichtteil,
    sozialhilfeRueckgriff,
    hinweise,
  };
}
