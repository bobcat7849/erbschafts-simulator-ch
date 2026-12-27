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
//   (verwitwet, E2) = ½ des gesetzlichen Erbanspruchs. Sozialhilfe-Rückgriff:
//   aus dem Nachlass (SHG BE Art. 42 / SHG ZH § 28), im Modell auf den
//   Nachlass begrenzt.
// - Verwandtenunterstützung (Art. 328/329 ZGB; SKOS-Richtlinien D.4.3,
//   Praxishilfe 2021): subsidiär — nur bei Bedarf des Elternteils, d. h.
//   wenn Vermögen und Liegenschaft aufgebraucht sind (Vermögensstand 0) und
//   ein Selbstdefizit > 0 besteht. Beitrag des Kindes je Heimjahr höchstens
//   ½ × (steuerbares Einkommen + Vermögensverzehr − Pauschale für gehobene
//   Lebensführung), gedeckelt auf den ungedeckten Bedarf (Restdefizit nach
//   Verbrauch des Vermögens). Pauschale/Freibetrag aus `bund.json`
//   (`verwandtenunterstuetzung`), je Kind Zuschläge; Vermögensverzehr nach
//   Altersquote 1/60 bis 1/20. Das verschenkte Haus zählt ab Übertragung zum
//   Vermögen des Kindes (netto, bei gemischter Schenkung abzüglich
//   Gegenleistung). Die Summe über die Heimjahre fliesst in die Beteiligung
//   des Kindes ein. Den Rest des Restdefizits trägt die Sozialhilfe
//   (Annahme: Sozialhilfe = Selbstdefizit − Verwandtenunterstützung;
//   der Vermögensstand Elternteil bleibt bei 0).
// - Hinweise ohne numerische Wirkung: rückzahlbare Vorschüsse (Art. 22 ELV,
//   generisch), Pfandeinbehalt (generisch, E7), Erbvorbezug (Art. 626/627 ZGB).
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
      hausEigentuemer: eintrag.hausEigentuemer === true,
      vermoegensstandAnfang: istZahl(eintrag.vermoegensstandAnfang?.wert)
        ? eintrag.vermoegensstandAnfang.wert
        : 0,
      vermoegensstandEnde: istZahl(eintrag.vermoegensstandEnde?.wert)
        ? eintrag.vermoegensstandEnde.wert
        : 0,
      liegenschaftswertEnde: istZahl(eintrag.liegenschaftswertEnde?.wert)
        ? eintrag.liegenschaftswertEnde.wert
        : 0,
      selbstdefizit: istZahl(eintrag.selbstdefizit?.wert)
        ? eintrag.selbstdefizit.wert
        : 0,
      restdefizit: istZahl(eintrag.restdefizit?.wert)
        ? eintrag.restdefizit.wert
        : 0,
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

function parseFaktor(text, bezeichnung) {
  if (typeof text !== 'string' || !/^\d+\/\d+$/.test(text)) {
    throw new Error(`Parameter ${bezeichnung}: Bruch wie «1/5» erwartet`);
  }
  const [zaehler, nenner] = text.split('/').map(Number);
  if (!Number.isFinite(zaehler) || !Number.isFinite(nenner) || nenner === 0) {
    throw new Error(`Parameter ${bezeichnung}: ungültiger Bruch`);
  }
  return zaehler / nenner;
}

function formatiereKurz(zahl) {
  return new Intl.NumberFormat('de-CH', { maximumFractionDigits: 0 }).format(
    Math.round(zahl),
  );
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
 *   EL-Reihe, mindestens 0 (Default: `finanz.uebrigesReinvermoegenChf`, E10)
 * @param {number} [argumente.sozialhilfeRueckgriffChf] Geforderter
 *   Sozialhilfe-Rückgriff (Fixture/Annahme; wird auf den Nachlass begrenzt)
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

  // SKOS-Richtlinien D.4.3: Parameter der Verwandtenunterstützung aus bund.json.
  const vusParam = pruefeParameter(
    parameter.verwandtenunterstuetzung,
    'verwandtenunterstuetzung',
  );
  const pauschaleAllein = verlangeZahl(
    vusParam.pauschaleAlleinstehendChfJahr,
    'verwandtenunterstuetzung.pauschaleAlleinstehendChfJahr',
  );
  const pauschaleVerheiratet = verlangeZahl(
    vusParam.pauschaleVerheiratetChfJahr,
    'verwandtenunterstuetzung.pauschaleVerheiratetChfJahr',
  );
  const pauschaleProKind = verlangeZahl(
    vusParam.pauschaleProKindChfJahr,
    'verwandtenunterstuetzung.pauschaleProKindChfJahr',
  );
  const freibetragAllein = verlangeZahl(
    vusParam.freibetragAlleinstehendChf,
    'verwandtenunterstuetzung.freibetragAlleinstehendChf',
  );
  const freibetragVerheiratet = verlangeZahl(
    vusParam.freibetragVerheiratetChf,
    'verwandtenunterstuetzung.freibetragVerheiratetChf',
  );
  const freibetragProKind = verlangeZahl(
    vusParam.freibetragProKindChf,
    'verwandtenunterstuetzung.freibetragProKindChf',
  );
  if (!Array.isArray(vusParam.verzehrQuoten) || vusParam.verzehrQuoten.length === 0) {
    throw new Error('Parameter verwandtenunterstuetzung.verzehrQuoten fehlt');
  }
  const verzehrQuoten = vusParam.verzehrQuoten.map((eintrag, index) => {
    if (!eintrag || typeof eintrag !== 'object') {
      throw new Error(`Parameter verwandtenunterstuetzung.verzehrQuoten[${index}] fehlt`);
    }
    if (!Number.isInteger(eintrag.abAlter)) {
      throw new Error(`Parameter verwandtenunterstuetzung.verzehrQuoten[${index}].abAlter fehlt`);
    }
    if (
      eintrag.bisAlter !== null &&
      eintrag.bisAlter !== undefined &&
      !Number.isInteger(eintrag.bisAlter)
    ) {
      throw new Error(`Parameter verwandtenunterstuetzung.verzehrQuoten[${index}].bisAlter ungültig`);
    }
    return {
      abAlter: eintrag.abAlter,
      bisAlter: eintrag.bisAlter ?? null,
      quote: parseFaktor(
        eintrag.faktor,
        `verwandtenunterstuetzung.verzehrQuoten[${index}].faktor`,
      ),
    };
  });
  const vusStand = verlangeText(vusParam.stand, 'verwandtenunterstuetzung.stand');

  const kind = eingabe.kind ?? {};
  const kindEinkommen = verlangeZahl(
    kind.einkommenChfJahr,
    'kind.einkommenChfJahr',
  );
  const kindVermoegen = verlangeZahl(kind.vermoegenChf, 'kind.vermoegenChf');
  const kindAlter = verlangeZahl(kind.alter, 'kind.alter');
  if (!Number.isInteger(kindAlter) || kindAlter < 18) {
    throw new Error('kind.alter muss eine ganze Zahl ab 18 sein');
  }
  const kindHaushalt = kind.haushalt;
  if (!['alleinstehend', 'verheiratet'].includes(kindHaushalt)) {
    throw new Error('kind.haushalt muss «alleinstehend» oder «verheiratet» sein');
  }
  const kindKinder = verlangeZahl(
    kind.kinderImHaushalt,
    'kind.kinderImHaushalt',
  );
  if (!Number.isInteger(kindKinder) || kindKinder < 0) {
    throw new Error('kind.kinderImHaushalt muss eine ganze Zahl ab 0 sein');
  }
  const vusPauschale =
    (kindHaushalt === 'verheiratet' ? pauschaleVerheiratet : pauschaleAllein) +
    kindKinder * pauschaleProKind;
  const vusFreibetrag =
    (kindHaushalt === 'verheiratet' ? freibetragVerheiratet : freibetragAllein) +
    kindKinder * freibetragProKind;
  const vusQuote = verzehrQuoten.find(
    (eintrag) =>
      kindAlter >= eintrag.abAlter &&
      (eintrag.bisAlter === null || kindAlter <= eintrag.bisAlter),
  );
  if (!vusQuote) {
    throw new Error(`Keine Verzehrquote für das Alter ${kindAlter} hinterlegt`);
  }

  const weg = eingabe.weg;
  if (!['erbfall', 'schenkung', 'gemischte-schenkung'].includes(weg)) {
    throw new Error(`Unbekannter Übertragungsweg «${weg}»`);
  }
  const uebrigesReinvermoegen = verlangeZahl(
    eingabe.finanz?.uebrigesReinvermoegenChf,
    'finanz.uebrigesReinvermoegenChf',
  );
  let vermoegensstand = Math.max(0, uebrigesReinvermoegen);
  if (vermoegensstandChf !== undefined && vermoegensstandChf !== null) {
    if (!istZahl(vermoegensstandChf)) {
      throw new Error('vermoegensstandChf muss eine Zahl sein');
    }
    // Annahme: Vermögensstand bleibt >= 0 (Floor 0); der ungedeckte Bedarf
    // wird von Verwandtenunterstützung und Sozialhilfe getragen.
    vermoegensstand = Math.max(0, vermoegensstandChf);
  }
  const verkehrswert = istZahl(eingabe.liegenschaft?.verkehrswertChf)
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
  // Annahme: der Vermögensstand bleibt >= 0 (Floor 0); der Nachlass wird
  // dadurch nicht negativ.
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
      ` + Vermögensstand ${Math.round(vermoegensstand)} (FR-014; E10)`;
  } else {
    nachlassWert = Math.max(0, vermoegensstand);
    nachlassQuelle =
      `Nachlass lebzeitige Übertragung: Vermögensstand ` +
      `${Math.round(vermoegensstand)} ohne Haus (FR-014; E10)`;
  }
  const nachlass = wertMitProvenance(nachlassWert, nachlassQuelle, stichtag);

  // Verwandtenunterstützung je Heimjahr (SKOS-Richtlinien D.4.3):
  // ½ × (steuerbares Einkommen des Kindes + Vermögensverzehr − Pauschale für
  // gehobene Lebensführung). Das verschenkte Haus zählt zum Vermögen des
  // Kindes, solange es ihm gehört (Elternteil nicht mehr Eigentümer): netto
  // (Verkehrswert − Hypothek), bei gemischter Schenkung abzüglich
  // Gegenleistung. Der Vermögensverzehr folgt der Altersquote (1/60 bis 1/20).
  const gegenleistung = istZahl(eingabe.uebertragung?.gegenleistungChf)
    ? eingabe.uebertragung.gegenleistungChf
    : 0;
  const geschenkterHausWert =
    weg === 'erbfall' ? 0 : Math.max(0, hausNetto - gegenleistung);
  const verwandtenunterstuetzungReihe = [];
  const sozialhilfeReihe = [];
  for (const zeile of zeilen) {
    const kindHausWert = zeile.hausEigentuemer ? 0 : geschenkterHausWert;
    const kindVermoegenJahr = kindVermoegen + kindHausWert;
    const kindVerzehr =
      Math.max(0, kindVermoegenJahr - vusFreibetrag) * vusQuote.quote;
    const anrechenbar = kindEinkommen + kindVerzehr;
    const skosBeitrag = Math.max(0, (anrechenbar - vusPauschale) / 2);
    // Subsidiär (Art. 328/329 ZGB): Verwandtenunterstützung nur bei Bedarf
    // des Elternteils — Vermögen des Elternteils (Vermögensstand und
    // Liegenschaft) ist aufgebraucht (null) und es besteht ein Selbstdefizit
    // > 0. Der Bedarf ist das Restdefizit (der in diesem Jahr nach Verbrauch
    // des Vermögens ungedeckte Teil des Selbstdefizits).
    const elternteilVermoegenNull =
      zeile.vermoegensstandEnde <= 0 && zeile.liegenschaftswertEnde <= 0;
    const bedarf =
      elternteilVermoegenNull && zeile.selbstdefizit > 0
        ? Math.max(0, zeile.restdefizit)
        : 0;
    const wert = bedarf > 0 ? Math.min(skosBeitrag, bedarf) : 0;
    let quelle;
    if (bedarf <= 0) {
      quelle =
        'Keine Verwandtenunterstützung: Elternteil hat noch Vermögen oder ' +
        'kein Selbstdefizit (kein Bedarf)';
    } else {
      quelle =
        `SKOS-Richtlinien D.4.3: ½ × (Einkommen ${formatiereKurz(kindEinkommen)} + ` +
        `Vermögensverzehr ${formatiereKurz(kindVerzehr)} − Pauschale ` +
        `${formatiereKurz(vusPauschale)}) = ${formatiereKurz(skosBeitrag)}` +
        (kindHausWert > 0
          ? `; inkl. Haus des Kindes ${formatiereKurz(kindHausWert)}`
          : '') +
        `; gedeckelt auf den ungedeckten Bedarf ${formatiereKurz(bedarf)} ` +
        '(Restdefizit nach Verbrauch des Vermögens)';
    }
    verwandtenunterstuetzungReihe.push({
      jahr: zeile.jahr,
      ...wertMitProvenance(wert, quelle, vusStand, {
        einkommenChfJahr: kindEinkommen,
        hausImKindesvermoegenChf: kindHausWert,
        vermoegenChf: kindVermoegenJahr,
        vermoegensverzehrChfJahr: kindVerzehr,
        freibetragChf: vusFreibetrag,
        pauschaleChfJahr: vusPauschale,
        umwandlungsquote: vusQuote.quote,
        skosBeitragChfJahr: skosBeitrag,
        bedarfChf: bedarf,
        vermoegensstandAnfangChf: zeile.vermoegensstandAnfang,
        vermoegensstandEndeChf: zeile.vermoegensstandEnde,
        liegenschaftswertEndeChf: zeile.liegenschaftswertEnde,
        selbstdefizitChfJahr: zeile.selbstdefizit,
        restdefizitChfJahr: zeile.restdefizit,
      }),
    });

    // Sozialhilfe (Annahme): trägt den ungedeckten Bedarf nach Abzug der
    // Verwandtenunterstützung; im Jahr des Vermögensverbrauchs ist nur das
    // Restdefizit massgebend. Der Vermögensstand Elternteil bleibt bei 0.
    const vermoegensverbrauch = Math.max(
      0,
      zeile.selbstdefizit - zeile.restdefizit,
    );
    const sozialhilfeWert = Math.max(0, bedarf - wert);
    let sozialhilfeQuelle;
    if (bedarf <= 0) {
      sozialhilfeQuelle =
        'Keine Sozialhilfe: kein ungedeckter Bedarf (Vermögen deckt das ' +
        'Selbstdefizit oder es besteht kein Selbstdefizit)';
    } else if (sozialhilfeWert <= 0) {
      sozialhilfeQuelle =
        `Keine Sozialhilfe: Verwandtenunterstützung ${formatiereKurz(wert)} ` +
        `deckt den ungedeckten Bedarf ${formatiereKurz(bedarf)}`;
    } else {
      sozialhilfeQuelle =
        `Sozialhilfe: Selbstdefizit ${formatiereKurz(zeile.selbstdefizit)}` +
        (vermoegensverbrauch > 0
          ? ` − Vermögensverbrauch ${formatiereKurz(vermoegensverbrauch)}`
          : '') +
        ` − Verwandtenunterstützung ${formatiereKurz(wert)} = ` +
        `${formatiereKurz(sozialhilfeWert)} (Annahme; Vermögensstand bleibt bei 0)`;
    }
    sozialhilfeReihe.push({
      jahr: zeile.jahr,
      ...wertMitProvenance(sozialhilfeWert, sozialhilfeQuelle, vusStand, {
        selbstdefizitChfJahr: zeile.selbstdefizit,
        restdefizitChfJahr: zeile.restdefizit,
        vermoegensverbrauchChfJahr: vermoegensverbrauch,
        bedarfChf: bedarf,
        verwandtenunterstuetzungChfJahr: wert,
      }),
    });
  }
  const verwandtenunterstuetzungWert = verwandtenunterstuetzungReihe.reduce(
    (gesamt, eintrag) => gesamt + eintrag.wert,
    0,
  );
  const verwandtenunterstuetzung = wertMitProvenance(
    verwandtenunterstuetzungWert,
    'Summe Verwandtenunterstützung über die Heimjahre (SKOS-Richtlinien D.4.3; ZGB Art. 328/329)',
    vusStand,
    { jahre: verwandtenunterstuetzungReihe.length },
  );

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

  const sozialhilfeWert = Math.min(sozialhilfeRueckgriffChf, nachlassWert);
  const sozialhilfeBegrenzt = sozialhilfeRueckgriffChf > nachlassWert;
  const sozialhilfeRueckgriff = wertMitProvenance(
    sozialhilfeWert,
    'SHG BE Art. 42 / SHG ZH § 28: Sozialhilfe-Rückgriff aus dem Nachlass; im Modell auf den Nachlass begrenzt',
    stichtag,
    {
      gefordert: sozialhilfeRueckgriffChf,
      begrenzt: sozialhilfeBegrenzt,
      grenze: nachlassWert,
      hinweis: sozialhilfeBegrenzt
        ? 'Sozialhilfe-Rückgriff auf den Nachlass begrenzt (SHG BE Art. 42 / SHG ZH § 28).'
        : 'Sozialhilfe-Rückgriff höchstens bis zum Nachlass (SHG BE Art. 42 / SHG ZH § 28).',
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
        '(Art. 328 ZGB), subsidiär nur bei ungedecktem Bedarf des Elternteils; der ' +
        'Beitrag des Kindes wird je Heimjahr nach SKOS-Richtlinien D.4.3 berechnet und ' +
        'in der Beteiligung des Kindes summiert.',
      quelle: 'ZGB Art. 328; ZGB Art. 329; SKOS-Richtlinien D.4.3',
      stand: vusStand,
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
      'Vermögensstand Elternteil am Erbfall (flüssig; E10: Stand am Ende der Bewohner-Reihe, sonst übriges Reinvermögen)',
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
    verwandtenunterstuetzung,
    verwandtenunterstuetzungReihe,
    sozialhilfeReihe,
    hinweise,
  };
}
