// public/src/engines/el.js — Ergänzungsleistungen (EL) im Pflegeheim je Jahr
// (FR-013, FR-004, E7, E9, E10, E11, design.md §4.3/§5). DOM-frei und in Node
// importierbar.
//
// Rechtskern (ELG SR 831.30, Fedlex eli/cc/2007/804/20260101, Stand 1.1.2026):
// - Art. 9a Abs. 1 ELG: Anspruch nur bei Reinvermögen unterhalb der
//   Vermögensschwelle (Gate VOR Verzehr/EL); exakt 100 000 → EL 0.
// - Art. 9a Abs. 2 ELG: eine Liegenschaft, die vom Elternteil bewohnt wird und
//   an der er Eigentum hat, ist nicht Bestandteil des Reinvermögens der Schwelle
//   (beide Bedingungen kumulativ); die Hypothek auf dieser ausgenommenen
//   Liegenschaft bleibt bei der Schwelle ausser Acht (Art. 2 Abs. 1 ELV).
// - Art. 11 Abs. 1 lit. c ELG: im Vermögensverzehr zählt die bewohnte eigene
//   Liegenschaft nur mit dem CHF 112 500 übersteigenden Netto-Wert; ab dem
//   Heimeintrittsjahr endet die Bewohnung (Jahresraster-Annahme C-001) und die
//   Liegenschaft zählt voll (netto nach Hypothek). Nach einer Übertragung ist
//   der Elternteil nicht mehr Eigentümer — die Liegenschaft zählt gar nicht.
// - Art. 11 Abs. 2 ELG: kantonaler Verzehr im Heim bis höchstens 1/5.
// - Modellannahme (Nutzerentscheidung, auf Praxisbasis): das vorbehaltene
//   Wohnrecht wird NICHT zum Vermögen angerechnet — es ist unveräusserlich
//   und nicht verwertbar; solange der Elternteil selbst wohnt, wirkt es als
//   Mietwert-Einnahme (Art. 12 ELV), im Heim entfällt das. Es wirkt im Modell
//   nur auf die Zuordnung der laufenden Kosten (Eigenmietwert-Effekt).
// - Schenkungs-Anrechnung (Art. 9a Abs. 3 i.V.m. Art. 11a Abs. 2 ELG,
//   Art. 17e ELV; Nutzerentscheidung): der verschenkte Netto-Wert
//   (Verkehrswert − Hypothek − Gegenleistung) zählt zum Reinvermögen der
//   Schwelle, ab dem 1. Januar des Folgejahres jährlich um 10 000 vermindert,
//   ohne zeitliches Limit; im Erbfall ohne Wirkung.
// - D5/Annahme (Nutzerentscheidung): reicht das flüssige Vermögen für die
//   ungedeckten Heimkosten nicht, wird die unbewohnte Liegenschaft verwertet;
//   danach fällt der Vermögensstand höchstens auf 0 (Floor 0). Der ungedeckte
//   Teil des Selbstdefizits (Restdefizit) wird von Verwandtenunterstützung
//   und Sozialhilfe getragen (Annahme, siehe beteiligung.js); Kennzeichnung
//   `sozialhilfe`. Im EL-Jahr deckt EL die laufenden Kosten; der Verzehr wird
//   auf den Stand begrenzt.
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

function tagestaxeHoechstbetrag({ parameter, pflegestufe, name }) {
  pruefeParameter(parameter, name);
  if (parameter.art === 'je-pflegestufe') {
    if (!Array.isArray(parameter.werte) || parameter.werte.length !== 12) {
      throw new Error(`Parameter ${name}.werte: 12 Werte erforderlich`);
    }
    const wert = parameter.werte[pflegestufe - 1];
    return {
      wert: verlangeZahl(wert, `${name}.werte[${pflegestufe - 1}]`),
      quelle: parameter.quelle,
      stand: parameter.stand,
    };
  }
  if (parameter.art === 'fix') {
    return {
      wert: verlangeZahl(parameter.wert, `${name}.wert`),
      quelle: parameter.quelle,
      stand: parameter.stand,
    };
  }
  throw new Error(`Parameter ${name}.art: unbekannter Wert «${parameter.art}»`);
}

function vorbereiten({
  eingabe,
  kantonModell,
  bundModell,
  heimTagestaxeChfTag,
  heimkostenChfJahr,
}) {
  if (!eingabe || !kantonModell || !bundModell) {
    throw new TypeError('eingabe, kantonModell und bundModell sind erforderlich');
  }
  const stichtag = verlangeText(bundModell.stichtag, 'bundModell.stichtag');
  const kantonParameter = kantonModell.parameter ?? {};
  const bundParameter = bundModell.parameter ?? {};

  const heimJahr = eingabe.heimEintritt?.jahr;
  const uebertragungJahr = eingabe.uebertragung?.jahr;
  const erbfallJahr = eingabe.erbfall?.jahr;
  const prognosejahre = eingabe.annahmen?.prognosejahre;
  const pflegestufe = eingabe.annahmen?.pflegestufe;
  if (!Number.isInteger(heimJahr)) {
    throw new Error('heimEintritt.jahr fehlt oder ist keine Jahreszahl');
  }
  if (!Number.isInteger(uebertragungJahr)) {
    throw new Error('uebertragung.jahr fehlt oder ist keine Jahreszahl');
  }
  if (!Number.isInteger(erbfallJahr)) {
    throw new Error('erbfall.jahr fehlt oder ist keine Jahreszahl');
  }
  // E9-Eigentümerfrage: bei Schenkung ab Übertragungsjahr, im Erbfall ab
  // Erbjahr (`erbfall.jahr`, E11).
  const besitzwechselJahr =
    eingabe.weg === 'erbfall' ? erbfallJahr : uebertragungJahr;
  if (!Number.isInteger(besitzwechselJahr)) {
    throw new Error('erbfall.jahr/uebertragung.jahr fehlt oder ist keine Jahreszahl');
  }
  if (!Number.isInteger(prognosejahre) || prognosejahre < 1) {
    throw new Error('annahmen.prognosejahre muss mindestens 1 betragen');
  }
  if (!Number.isInteger(pflegestufe) || pflegestufe < 1 || pflegestufe > 12) {
    throw new Error('annahmen.pflegestufe muss eine ganze Zahl von 1 bis 12 sein');
  }
  if (heimTagestaxeChfTag !== undefined && heimTagestaxeChfTag !== null) {
    if (!istZahl(heimTagestaxeChfTag) || heimTagestaxeChfTag < 0) {
      throw new Error('heimTagestaxeChfTag muss eine nicht-negative Zahl sein');
    }
  }
  let heimkostenJahr = null;
  if (heimkostenChfJahr !== undefined && heimkostenChfJahr !== null) {
    if (!istZahl(heimkostenChfJahr) || heimkostenChfJahr < 0) {
      throw new Error('heimkostenChfJahr muss eine nicht-negative Zahl sein');
    }
    heimkostenJahr = heimkostenChfJahr;
  }

  const ahvIvRente = verlangeZahl(
    eingabe.finanz?.ahvIvRenteChfJahr,
    'finanz.ahvIvRenteChfJahr',
  );
  const pkRente = verlangeZahl(
    eingabe.finanz?.pkRenteChfJahr,
    'finanz.pkRenteChfJahr',
  );
  const uebrigesReinvermoegen = verlangeZahl(
    eingabe.finanz?.uebrigesReinvermoegenChf,
    'finanz.uebrigesReinvermoegenChf',
  );
  const verkehrswert = istZahl(eingabe.liegenschaft?.verkehrswertChf)
    ? eingabe.liegenschaft.verkehrswertChf
    : 0;
  const hypothek = istZahl(eingabe.liegenschaft?.hypothekChf)
    ? eingabe.liegenschaft.hypothekChf
    : 0;
  const hausNetto = Math.max(0, verkehrswert - hypothek);
  const selbstbewohnt =
    (eingabe.nutzung?.form ?? 'selbstbewohnt') === 'selbstbewohnt';

  // Schenkungs-Anrechnung (Art. 9a Abs. 3 i.V.m. Art. 11a Abs. 2 ELG,
  // Art. 17e ELV; Nutzerentscheidung): bei lebzeitiger Übertragung zählt der
  // verschenkte Netto-Wert (Verkehrswert − Hypothek − Gegenleistung) zum
  // Reinvermögen der Schwelle, als wäre nie verzichtet worden — ab dem
  // 1. Januar des Folgejahres jährlich um 10 000 vermindert (Art. 17e ELV),
  // ohne zeitliches Limit. Im Erbfall keine Schenkung.
  //
  // Das vorbehaltene Wohnrecht wird dagegen NICHT zum Vermögen angerechnet
  // (Nutzerentscheidung auf Praxisbasis): es ist unveräusserlich und nicht
  // verwertbar; solange der Elternteil selbst wohnt, wirkt es als Mietwert-
  // Einnahme (Art. 12 ELV), im Heim entfällt das. Es wirkt im Modell nur auf
  // die Zuordnung der laufenden Kosten (Eigenmietwert-Effekt, laufende-kosten.js).
  const gegenleistung = istZahl(eingabe.uebertragung?.gegenleistungChf)
    ? eingabe.uebertragung.gegenleistungChf
    : 0;
  const schenkungAnrechnungWert =
    eingabe.weg === 'erbfall'
      ? 0
      : Math.max(0, hausNetto - gegenleistung);

  // Bundesparameter
  const freibetragParam = pruefeParameter(
    bundParameter.elFreibetragChf,
    'elFreibetragChf',
  );
  const freibetrag = verlangeZahl(
    freibetragParam.chf,
    'elFreibetragChf.chf',
  );
  const schwelleParam = pruefeParameter(
    bundParameter.vermoegensschwelleChf,
    'vermoegensschwelleChf',
  );
  const schwelle = verlangeZahl(
    schwelleParam.chf,
    'vermoegensschwelleChf.chf',
  );
  const obergrenzeParam = pruefeParameter(
    bundParameter.vermoegensverzehrObergrenze,
    'vermoegensverzehrObergrenze',
  );
  const obergrenzeFaktor = parseFaktor(
    obergrenzeParam.faktor,
    'vermoegensverzehrObergrenze.faktor',
  );
  const liegenschaftFreibetragParam = pruefeParameter(
    bundParameter.elLiegenschaftFreibetragChf,
    'elLiegenschaftFreibetragChf',
  );
  const liegenschaftFreibetrag = verlangeZahl(
    liegenschaftFreibetragParam.chf,
    'elLiegenschaftFreibetragChf.chf',
  );
  const bewohnungParam = pruefeParameter(
    bundParameter.elHeimeintrittBewohnung,
    'elHeimeintrittBewohnung',
  );
  const kvgParam = pruefeParameter(
    bundParameter.kvgPraemieDefault,
    'kvgPraemieDefault',
  );
  const kvgJahr = istZahl(kvgParam.chfJahr)
    ? kvgParam.chfJahr
    : verlangeZahl(kvgParam.chfMonat, 'kvgPraemieDefault.chfMonat') * 12;

  // Kantonsparameter
  const tagestaxeHoechst = tagestaxeHoechstbetrag({
    parameter: kantonParameter.elTagestaxeHoechstbetrag,
    pflegestufe,
    name: 'elTagestaxeHoechstbetrag',
  });
  const auslagenParam = pruefeParameter(
    kantonParameter.persoenlicheAuslagen,
    'persoenlicheAuslagen',
  );
  const auslagenMonat = verlangeZahl(
    auslagenParam.chfMonat,
    'persoenlicheAuslagen.chfMonat',
  );
  const verzehrParam = pruefeParameter(
    kantonParameter.vermoegensverzehrImHeim,
    'vermoegensverzehrImHeim',
  );
  const kantonVerzehrFaktor = parseFaktor(
    verzehrParam.faktor,
    'vermoegensverzehrImHeim.faktor',
  );
  const verzehrFaktor = Math.min(kantonVerzehrFaktor, obergrenzeFaktor);

  const anmeldeFrist = bundParameter.elAnmeldungFrist;
  const fristMonate = istZahl(anmeldeFrist?.monate) ? anmeldeFrist.monate : 6;
  const fristQuelle =
    typeof anmeldeFrist?.quelle === 'string' && anmeldeFrist.quelle.trim() !== ''
      ? anmeldeFrist.quelle
      : 'Art. 12 Abs. 2 ELG (SR 831.30)';
  const fristStand =
    typeof anmeldeFrist?.stand === 'string' && anmeldeFrist.stand.trim() !== ''
      ? anmeldeFrist.stand
      : stichtag;

  const tagestaxeAnrechenbar =
    heimTagestaxeChfTag !== undefined && heimTagestaxeChfTag !== null
      ? Math.min(heimTagestaxeChfTag, tagestaxeHoechst.wert)
      : tagestaxeHoechst.wert;
  const tagestaxeJahr = tagestaxeAnrechenbar * 365;
  const auslagenJahr = auslagenMonat * 12;
  const ausgabenGesamt = tagestaxeJahr + auslagenJahr + kvgJahr;
  const renten = ahvIvRente + pkRente;

  const staende = [
    freibetragParam.stand,
    schwelleParam.stand,
    obergrenzeParam.stand,
    liegenschaftFreibetragParam.stand,
    bewohnungParam.stand,
    kvgParam.stand,
    tagestaxeHoechst.stand,
    auslagenParam.stand,
    verzehrParam.stand,
    stichtag,
  ];
  const summenStand = spaetesterStand(staende);

  return {
    eingabe,
    kantonModell,
    heimJahr,
    uebertragungJahr,
    erbfallJahr,
    besitzwechselJahr,
    prognosejahre,
    stichtag,
    ahvIvRente,
    pkRente,
    uebrigesReinvermoegen,
    verkehrswert,
    hausNetto,
    hypothek,
    gegenleistung,
    schenkungAnrechnungWert,
    selbstbewohnt,
    freibetragParam,
    freibetrag,
    schwelleParam,
    schwelle,
    obergrenzeParam,
    obergrenzeFaktor,
    liegenschaftFreibetragParam,
    liegenschaftFreibetrag,
    bewohnungParam,
    kvgParam,
    kvgJahr,
    tagestaxeHoechst,
    auslagenParam,
    auslagenMonat,
    verzehrParam,
    verzehrFaktor,
    fristMonate,
    fristQuelle,
    fristStand,
    tagestaxeAnrechenbar,
    tagestaxeJahr,
    auslagenJahr,
    ausgabenGesamt,
    renten,
    summenStand,
    heimTagestaxeChfTag,
    heimkostenChfJahr: heimkostenJahr,
  };
}

function berechneZeile(kontext, jahr, vermoegensstandChf, hausWertChf) {
  const {
    eingabe,
    kantonModell,
    heimJahr,
    stichtag,
    ahvIvRente,
    pkRente,
    hausNetto,
    verkehrswert,
    schenkungAnrechnungWert,
    hypothek,
    gegenleistung,
    uebertragungJahr,
    selbstbewohnt,
    freibetragParam,
    freibetrag,
    schwelleParam,
    schwelle,
    liegenschaftFreibetragParam,
    liegenschaftFreibetrag,
    bewohnungParam,
    kvgParam,
    kvgJahr,
    tagestaxeHoechst,
    auslagenParam,
    auslagenMonat,
    verzehrParam,
    verzehrFaktor,
    tagestaxeAnrechenbar,
    tagestaxeJahr,
    auslagenJahr,
    ausgabenGesamt,
    renten,
    summenStand,
    heimTagestaxeChfTag,
    besitzwechselJahr,
    heimkostenChfJahr,
  } = kontext;
  const stand = vermoegensstandChf;
  // Aktueller Liegenschaftswert (D5-Verwertung trägt ihn ab; ohne Angabe
  // der Verkehrswert netto).
  const hausWertEingang = hausWertChf ?? hausNetto;

  // Eigentum besteht, bis die Übertragung (Schenkung) bzw. das Erbjahr
  // im Jahresraster wirksam wird (FR-004). Bewohnung endet mit dem
  // Heimeintrittsjahr (E9, gepinnte Jahresraster-Annahme C-001).
  const eigentuemer = jahr < besitzwechselJahr;
  const bewohnt = selbstbewohnt && eigentuemer && jahr < heimJahr;

  // Art. 9a Abs. 2 ELG: bewohnte eigene Liegenschaft zählt nicht zum
  // Reinvermögen der Schwelle; die Hypothek darauf bleibt ausser Acht
  // (Art. 2 Abs. 1 ELV). Sonst zählt die Liegenschaft mit ihrem aktuellen
  // Wert (nach allfälliger Verwertung, D5).
  const hausInSchwelle = eigentuemer && !bewohnt && hausWertEingang > 0;
  const hausWert = hausInSchwelle || (eigentuemer && bewohnt)
    ? hausWertEingang
    : 0;
  // Art. 17e ELV: volle Anrechnung im Schenkungsjahr und am 1. Januar des
  // Folgejahres; danach jährlich um 10 000 vermindert, bis der Betrag 0 ist.
  const schenkungAbzuege = Math.max(0, jahr - uebertragungJahr - 1);
  const schenkungAnrechnung =
    schenkungAnrechnungWert > 0
      ? Math.max(0, schenkungAnrechnungWert - 10000 * schenkungAbzuege)
      : 0;
  const schwelleVermoegen =
    stand + (hausInSchwelle ? hausWert : 0) + schenkungAnrechnung;
  const anspruchVoraussetzung = schwelleVermoegen < schwelle;

  // Art. 11 Abs. 1 lit. c ELG: bewohnte eigene Liegenschaft nur mit dem
  // CHF 112 500 übersteigenden Netto-Wert; unbewohnt oder nach Übertragung
  // entsprechend voll bzw. gar nicht. E10: der flüssige Vermögensstand
  // (Jahresanfang) geht ein.
  let hausVerzehrAnteil = 0;
  if (eigentuemer && bewohnt) {
    hausVerzehrAnteil = Math.max(0, hausWert - liegenschaftFreibetrag);
  } else if (eigentuemer) {
    hausVerzehrAnteil = hausWert;
  }
  const vermoegenFuerVerzehr = stand + hausVerzehrAnteil;

  let verzehr = 0;
  let verzehrBasis = 0;
  let verzehrGrund = null;
  let elAnspruch = 0;
  let selbstdefizit = 0;
  let restdefizit = 0;
  let verlangteAbbuchung = 0;
  if (anspruchVoraussetzung) {
    verzehrBasis = Math.max(0, vermoegenFuerVerzehr - freibetrag);
    verzehr = verzehrBasis * verzehrFaktor;
    const einnahmen = renten + verzehr;
    elAnspruch = Math.max(0, ausgabenGesamt - einnahmen);
    // E10/D1: im EL-Jahr bucht der Verzehr den Vermögensstand ab.
    verlangteAbbuchung = verzehr;
  } else {
    verzehrGrund =
      'Kein Anspruch: Reinvermögen erreicht die Vermögensschwelle (Art. 9a ELG); Verzehr und EL nicht berechnet.';
    // E10/D3: ohne EL-Anspruch zahlt der Elternteil Heimkosten, persönliche
    // Auslagen und KVG-Prämie abzüglich Renten selbst (Selbstdefizit).
    selbstdefizit =
      heimkostenChfJahr !== null
        ? Math.max(0, heimkostenChfJahr + auslagenJahr + kvgJahr - renten)
        : 0;
    verlangteAbbuchung = selbstdefizit;
  }
  // D5 (Nutzerentscheidung): reicht das flüssige Vermögen für die ungedeckten
  // Heimkosten nicht, wird die unbewohnte Liegenschaft verwertet (Verkauf zum
  // Verkehrswert netto; Sozialhilfe-Praxis verlangt Verwertung) — der Erlös
  // zahlt die Heimkosten weiter; unterschreitet das Vermögen die Schwelle,
  // greift EL (mit Vermögensverzehr). Bei der Schenkung gibt es keine
  // verwertbare Liegenschaft (Haus gehört dem Kind). Die Verwertung läuft nur
  // in der Selbstzahlphase — im EL-Jahr deckt EL die laufenden Heimkosten.
  const restNachFluessig = Math.max(0, verlangteAbbuchung - Math.max(0, stand));
  const verwertung =
    !anspruchVoraussetzung && restNachFluessig > 0 && hausInSchwelle && hausWert > 0
      ? hausWert
      : 0;
  // Annahme (Nutzerentscheidung): der Vermögensstand bleibt >= 0 (Floor 0).
  // Der ungedeckte Teil des Selbstdefizits (Restdefizit) wird von
  // Verwandtenunterstützung und Sozialhilfe getragen (beteiligung.js).
  // Im EL-Jahr deckt EL die laufenden Kosten; der Verzehr ist auf den
  // vorhandenen Stand begrenzt.
  const verfuegbar = Math.max(0, stand) + verwertung;
  const abbuchung = Math.min(verlangteAbbuchung, verfuegbar);
  restdefizit =
    !anspruchVoraussetzung ? Math.max(0, verlangteAbbuchung - verfuegbar) : 0;
  const vermoegensstandEnde = Math.max(0, verfuegbar - abbuchung);
  const liegenschaftswertEnde = eigentuemer
    ? Math.max(0, hausWert - verwertung)
    : 0;
  const einnahmenGesamt = renten + verzehr;

  const kennzeichnung = [];
  if (verwertung > 0) {
    kennzeichnung.push({
      art: 'liegenschaft-verwertet',
      text:
        `Liegenschaft verwertet: Verkauf zum Verkehrswert netto ` +
        `(CHF ${Math.round(verwertung)}); der Erlös zahlt die Heimkosten ` +
        '(D5, Nutzerentscheidung; Sozialhilfe-Praxis verlangt Verwertung).',
      quelle: 'docs/design.md §5 (D5: Verwertung der Liegenschaft)',
      stand: summenStand,
    });
  }
  if (restdefizit > 0) {
    kennzeichnung.push({
      art: 'sozialhilfe',
      text:
        `Vermögen aufgebraucht: CHF ${Math.round(restdefizit)} ungedeckter Bedarf ` +
        '(Verwandtenunterstützung und Sozialhilfe; Annahme, Vermögensstand bleibt bei 0).',
      quelle:
        'docs/design.md §5 (E10: Vermögensstand Floor 0; Sozialhilfe-Annahme)',
      stand: summenStand,
    });
  }

  let vermoegenQuelle;
  let vermoegenStand;
  // Nutzeraufklärung der Zusätze zur Schwelle (Schenkungs-Anrechnung); die
  // Liegenschaft wird als Teil der Quelle genannt.
  const hatZuschlaege = schenkungAnrechnung > 0;
  if (hatZuschlaege) {
    const teile = [];
    if (schenkungAnrechnung > 0) {
      teile.push(
        `Schenkungs-Anrechnung ${Math.round(schenkungAnrechnung)} ` +
          '(Art. 9a Abs. 3 i.V.m. Art. 11a Abs. 2 ELG, Art. 17e ELV)',
      );
    }
    if (hausInSchwelle) {
      teile.push(
        'Art. 9a Abs. 2 ELG (SR 831.30): Liegenschaft netto nach Hypothek',
      );
    }
    vermoegenQuelle =
      `Reinvermögen der Schwelle: flüssiger Stand + ${teile.join(' + ')}`;
    vermoegenStand = summenStand;
  } else if (!eigentuemer) {
    vermoegenQuelle =
      'Vermögensstand ohne Liegenschaft (kein Eigentum, FR-004, E10)';
    vermoegenStand = summenStand;
  } else if (bewohnt) {
    vermoegenQuelle =
      'Art. 9a Abs. 2 ELG (SR 831.30): selbstbewohnte Liegenschaft im Eigentum des Elternteils nicht Bestandteil des Reinvermögens; Hypothek nach Art. 2 Abs. 1 ELV ausser Acht';
    vermoegenStand = bewohnungParam.stand;
  } else {
    vermoegenQuelle =
      'Art. 9a Abs. 2 ELG (SR 831.30): Eigentum ab Heimeintrittsjahr nicht mehr bewohnt; Liegenschaft netto nach Hypothek im Reinvermögen (FR-004)';
    vermoegenStand = bewohnungParam.stand;
  }

  let verzehrVermoegenQuelle;
  let verzehrVermoegenStand;
  if (!eigentuemer) {
    verzehrVermoegenQuelle =
      'Vermögensstand ohne Liegenschaft (kein Eigentum, FR-004, E10)';
    verzehrVermoegenStand = summenStand;
  } else if (bewohnt) {
    verzehrVermoegenQuelle = liegenschaftFreibetragParam.quelle;
    verzehrVermoegenStand = liegenschaftFreibetragParam.stand;
  } else {
    verzehrVermoegenQuelle =
      'Art. 11 Abs. 1 lit. c ELG (SR 831.30): unbewohnte Liegenschaft netto nach Hypothek voll beim Vermögen (Bewohnung ab Heimeintrittsjahr entfällt)';
    verzehrVermoegenStand = bewohnungParam.stand;
  }

  return {
    jahr,
    hausImVermoegen: hausInSchwelle,
    hausBewohnt: bewohnt,
    hausEigentuemer: eigentuemer,
    bewohnung: wertMitProvenance(
      bewohnt,
      bewohnungParam.quelle,
      bewohnungParam.stand,
      {
        annahme: bewohnungParam.annahme === true,
        eigentuemer,
        selbstbewohnt,
      },
    ),
    anspruch: wertMitProvenance(
      anspruchVoraussetzung,
      schwelleParam.quelle,
      schwelleParam.stand,
      { art: 'vermoegensschwelle' },
    ),
    vermoegen: wertMitProvenance(
      schwelleVermoegen,
      vermoegenQuelle,
      vermoegenStand,
      { hausImVermoegen: hausInSchwelle },
    ),
    schenkungAnrechnung: wertMitProvenance(
      schenkungAnrechnung,
      schenkungAnrechnungWert > 0
        ? `Schenkungs-Anrechnung (Art. 9a Abs. 3 i.V.m. Art. 11a Abs. 2 ELG, ` +
          `Art. 17e ELV): verschenkter Netto-Wert CHF ` +
          `${new Intl.NumberFormat('de-CH').format(Math.round(schenkungAnrechnungWert))} ` +
          '(Verkehrswert − Hypothek − Gegenleistung)' +
          `, im Jahr ${jahr} um ` +
          `${new Intl.NumberFormat('de-CH').format(10000 * schenkungAbzuege)} vermindert`
        : 'Keine Schenkungs-Anrechnung (Erbfall oder kein verschenkter Netto-Wert)',
      schenkungAnrechnungWert > 0 ? summenStand : stichtag,
      {
        schenkungswert: schenkungAnrechnungWert,
        verkehrswert,
        hypothek,
        gegenleistung,
        hausNetto,
        schenkungsjahr: uebertragungJahr,
        abzuege: schenkungAbzuege,
      },
    ),
    vermoegenFuerVerzehr: wertMitProvenance(
      vermoegenFuerVerzehr,
      verzehrVermoegenQuelle,
      verzehrVermoegenStand,
      {
        hausAnteil: hausVerzehrAnteil,
        liegenschaftFreibetrag: bewohnt ? liegenschaftFreibetrag : null,
      },
    ),
    verzehrBasis: wertMitProvenance(
      verzehrBasis,
      'Verzehr-Basis: massgebendes Vermögen − Freibetrag (Art. 11 Abs. 1 lit. c ELG)',
      summenStand,
    ),
    vermoegensschwelle: wertMitProvenance(
      schwelle,
      schwelleParam.quelle,
      schwelleParam.stand,
    ),
    freibetrag: wertMitProvenance(
      freibetrag,
      freibetragParam.quelle,
      freibetragParam.stand,
    ),
    // Durchreichung: liegt die tatsächlich verrechnete Heim-Tagestaxe unter
    // dem Höchstansatz, nennt die Quelle beide Werte; sonst die BSV-Quelle
    // des Höchstansatzes allein (Art. 10 Abs. 2 ELG).
    tagestaxeAnrechenbar: wertMitProvenance(
      tagestaxeAnrechenbar,
      heimTagestaxeChfTag !== undefined && heimTagestaxeChfTag !== null
        ? `Art. 10 Abs. 2 ELG (SR 831.30): tatsächlich verrechnete ` +
          `Heim-Tagestaxe CHF ${heimTagestaxeChfTag}/Tag, höchstens ` +
          `Höchstansatz ${tagestaxeHoechst.wert} (${tagestaxeHoechst.quelle})`
        : tagestaxeHoechst.quelle,
      tagestaxeHoechst.stand,
      {
        hoechstbetrag: tagestaxeHoechst.wert,
        verrechnet:
          heimTagestaxeChfTag !== undefined && heimTagestaxeChfTag !== null
            ? heimTagestaxeChfTag
            : null,
      },
    ),
    tagestaxeJahr: wertMitProvenance(
      tagestaxeJahr,
      heimTagestaxeChfTag !== undefined && heimTagestaxeChfTag !== null
        ? `Art. 10 Abs. 2 ELG (SR 831.30): tatsächlich verrechnete ` +
          `Heim-Tagestaxe CHF ${heimTagestaxeChfTag}/Tag × 365, höchstens ` +
          `Höchstansatz ${tagestaxeHoechst.wert} (${tagestaxeHoechst.quelle})`
        : tagestaxeHoechst.quelle,
      tagestaxeHoechst.stand,
      { tage: 365 },
    ),
    persoenlicheAuslagen: wertMitProvenance(
      auslagenJahr,
      auslagenParam.quelle,
      auslagenParam.stand,
      { chfMonat: auslagenMonat },
    ),
    kvgPraemie: wertMitProvenance(
      kvgJahr,
      kvgParam.quelle,
      kvgParam.stand,
      { annahme: kvgParam.annahme === true },
    ),
    ausgaben: wertMitProvenance(
      ausgabenGesamt,
      'Summe anerkannter Ausgaben: Tagestaxe + persönliche Auslagen + KVG-Prämie (FR-013)',
      summenStand,
    ),
    ahvIvRente: wertMitProvenance(
      ahvIvRente,
      'Eingabe: finanz.ahvIvRenteChfJahr (FR-006)',
      stichtag,
    ),
    pkRente: wertMitProvenance(
      pkRente,
      'Eingabe: finanz.pkRenteChfJahr (FR-006)',
      stichtag,
    ),
    renten: wertMitProvenance(
      renten,
      'Summe Renten: AHV/IV + Pensionskasse (FR-013)',
      spaetesterStand([stichtag]),
    ),
    vermoegensverzehr: wertMitProvenance(
      verzehr,
      verzehrParam.quelle,
      verzehrParam.stand,
      {
        faktor: verzehrFaktor,
        annahme: verzehrParam.annahme === true,
        hausAnteil: hausVerzehrAnteil,
        ...(verzehrGrund ? { grund: verzehrGrund } : {}),
      },
    ),
    einnahmen: wertMitProvenance(
      einnahmenGesamt,
      'Summe anrechenbarer Einnahmen: Renten + Vermögensverzehr (FR-013)',
      summenStand,
    ),
    elAnspruch: wertMitProvenance(
      elAnspruch,
      anspruchVoraussetzung
        ? 'EL-Anspruch: anerkannte Ausgaben − anrechenbare Einnahmen (FR-013)'
        : 'Kein EL-Anspruch: Reinvermögen ≥ Vermögensschwelle (Art. 9a ELG)',
      summenStand,
    ),
    vermoegensstandAnfang: wertMitProvenance(
      stand,
      'Vermögensstand Jahresanfang (flüssiges Reinvermögen, E10)',
      summenStand,
    ),
    vermoegensstandEnde: wertMitProvenance(
      vermoegensstandEnde,
      'Vermögensstand Jahresende: Stand Jahresanfang + Verwertungserlös − Abbuchung, mindestens 0 (E10; Annahme: Floor 0)',
      summenStand,
    ),
    liegenschaftswertEnde: wertMitProvenance(
      liegenschaftswertEnde,
      eigentuemer
        ? 'Liegenschaftswert Jahresende: Verkehrswert netto − Verwertung durch ungedeckte Heimkosten (D5, Nutzerentscheidung)'
        : 'Keine Liegenschaft des Elternteils (nach Übertragung)',
      summenStand,
      { hausAbbuchung: verwertung },
    ),
    selbstdefizit: wertMitProvenance(
      selbstdefizit,
      anspruchVoraussetzung
        ? 'EL-Jahr: kein Selbstdefizit; Bedarf über Verzehr und EL gedeckt (E10)'
        : 'Selbstdefizit: Heimkosten + persönliche Auslagen + KVG-Prämie − Renten (E10/D3)',
      summenStand,
    ),
    restdefizit: wertMitProvenance(
      restdefizit,
      'Restdefizit: ungedeckter Teil des Selbstdefizits nach Verbrauch des Vermögens (Annahme: Verwandtenunterstützung und Sozialhilfe tragen den Rest)',
      summenStand,
    ),
    kennzeichnung,
  };
}

/**
 * Bewertet ein einzelnes EL-Jahr (auch ein Jahr vor dem Heimeintritt für die
 * Art.-9a-Abs.-2-Prüfung der bewohnten Liegenschaft).
 *
 * @param {object} argumente
 * @param {object} argumente.eingabe Normalisierte Eingabe (§4.1)
 * @param {object} argumente.kantonModell Geladenes Kantonsmodell
 * @param {object} argumente.bundModell Geladenes Bundesmodell
 * @param {number} argumente.jahr Bezugsjahr
 * @param {number} [argumente.heimTagestaxeChfTag] Vom Heim verrechnete Tagestaxe
 * @param {number} [argumente.heimkostenChfJahr] Heimkosten zulasten des
 *   Bewohners je Jahr (E10, Selbstzahlung ohne EL-Anspruch)
 * @returns {object} EL-Zeile mit Provenance je Wert
 */
export function berechneELJahr({
  eingabe,
  kantonModell,
  bundModell,
  jahr,
  heimTagestaxeChfTag,
  heimkostenChfJahr,
}) {
  if (!Number.isInteger(jahr)) {
    throw new Error('jahr muss eine ganze Jahreszahl sein');
  }
  const kontext = vorbereiten({
    eingabe,
    kantonModell,
    bundModell,
    heimTagestaxeChfTag,
    heimkostenChfJahr,
  });
  return berechneZeile(kontext, jahr, kontext.uebrigesReinvermoegen);
}

/**
 * Berechnet den EL-Anspruch je Jahr ab Heimeintritt über `prognosejahre − 1`
 * Jahre (bis vor das Todesjahr `erbfall.jahr`, E11). Der Vermögensstand
 * (Start `finanz.uebrigesReinvermoegenChf`) läuft mit der jährlichen
 * Abbuchung mit (E10).
 *
 * @param {object} argumente
 * @param {object} argumente.eingabe Normalisierte Eingabe (§4.1)
 * @param {object} argumente.kantonModell Geladenes Kantonsmodell
 * @param {object} argumente.bundModell Geladenes Bundesmodell
 * @param {number} [argumente.heimTagestaxeChfTag] Vom Heim verrechnete Tagestaxe
 *   (optional; ohne Angabe wird der kantonale Höchstbetrag anrechenbar)
 * @param {number} [argumente.heimkostenChfJahr] Heimkosten zulasten des
 *   Bewohners je Jahr (E10; ohne Angabe kein Vermögenentzug im Nicht-EL-Jahr)
 * @returns {{ reihe: object[], kumuliert: object, hinweise: object[] }}
 */
export function berechneEL({
  eingabe,
  kantonModell,
  bundModell,
  heimTagestaxeChfTag,
  heimkostenChfJahr,
}) {
  const kontext = vorbereiten({
    eingabe,
    kantonModell,
    bundModell,
    heimTagestaxeChfTag,
    heimkostenChfJahr,
  });
  const {
    heimJahr,
    erbfallJahr,
    summenStand,
    fristMonate,
    fristQuelle,
    fristStand,
    uebrigesReinvermoegen,
    eingabe: eingabeKontext,
  } = kontext;

  const reihe = [];
  let kumuliertEl = 0;
  let stand = uebrigesReinvermoegen;
  let hausWert = kontext.hausNetto;

  // E11: Heim-EL-Reihe nur bis vor das Todesjahr (Länge prognosejahre − 1).
  for (let jahr = heimJahr; jahr < erbfallJahr; jahr += 1) {
    const zeile = berechneZeile(kontext, jahr, stand, hausWert);
    kumuliertEl += zeile.elAnspruch.wert;
    stand = zeile.vermoegensstandEnde.wert;
    hausWert = zeile.liegenschaftswertEnde.wert;
    reihe.push(zeile);
  }

  const kumuliert = wertMitProvenance(
    kumuliertEl,
    'Summe EL-Anspruch über den Prognosezeitraum (FR-013)',
    summenStand,
  );

  const hinweise = [
    {
      regel: '6-monats-regel',
      text:
        `EL-Bezug ab Eintrittsjahr ${heimJahr} im Jahresraster vereinfacht; ` +
        `EL-Anmeldung innert ${fristMonate} Monaten ab Heimeintritt (Art. 12 Abs. 2 ELG).`,
      quelle: fristQuelle,
      stand: fristStand,
    },
  ];

  return {
    kanton: kantonModell.kanton,
    weg: eingabeKontext.weg,
    reihe,
    kumuliert,
    hinweise,
  };
}
