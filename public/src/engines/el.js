// public/src/engines/el.js — Ergänzungsleistungen (EL) im Pflegeheim je Jahr
// (FR-013, FR-004, E7, E9, design.md §4.3/§5). DOM-frei und in Node importierbar.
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
//
// Jeder Ergebniswert trägt `{ wert, quelle, stand }`; ungerundet gerechnet,
// gerundet wird erst in der Anzeige (C-004).

function istZahl(wert) {
  return typeof wert === 'number' && Number.isFinite(wert);
}

function verlangeText(wert, bezeichnung) {
  if (typeof wert !== 'string' || wert.trim().length === 0) {
    throw new Error(`Parameter ${bezeichnung}: quelle/stand fehlt`);
  }
  return wert;
}

function verlangeZahl(wert, bezeichnung) {
  if (!istZahl(wert)) {
    throw new Error(`Parameter ${bezeichnung}: Zahl fehlt oder ist offen`);
  }
  return wert;
}

function pruefeParameter(parameter, name) {
  if (!parameter || typeof parameter !== 'object') {
    throw new Error(`Parameter «${name}» fehlt`);
  }
  verlangeText(parameter.quelle, `${name}.quelle`);
  verlangeText(parameter.stand, `${name}.stand`);
  return parameter;
}

function wertMitProvenance(wert, quelle, stand, extra = {}) {
  verlangeText(quelle, 'quelle');
  verlangeText(stand, 'stand');
  return { wert, quelle, stand, ...extra };
}

function spaetesterStand(staende) {
  const gueltig = staende.filter(
    (stand) => typeof stand === 'string' && stand.trim().length > 0,
  );
  if (gueltig.length === 0) {
    throw new Error('Summe ohne Stand');
  }
  return gueltig.sort().at(-1);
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

function vorbereiten({ eingabe, kantonModell, bundModell, heimTagestaxeChfTag }) {
  if (!eingabe || !kantonModell || !bundModell) {
    throw new TypeError('eingabe, kantonModell und bundModell sind erforderlich');
  }
  const stichtag = verlangeText(bundModell.stichtag, 'bundModell.stichtag');
  const kantonParameter = kantonModell.parameter ?? {};
  const bundParameter = bundModell.parameter ?? {};

  const heimJahr = eingabe.heimEintritt?.jahr;
  const uebertragungJahr = eingabe.uebertragung?.jahr;
  const prognosejahre = eingabe.annahmen?.prognosejahre;
  const pflegestufe = eingabe.annahmen?.pflegestufe;
  if (!Number.isInteger(heimJahr)) {
    throw new Error('heimEintritt.jahr fehlt oder ist keine Jahreszahl');
  }
  if (!Number.isInteger(uebertragungJahr)) {
    throw new Error('uebertragung.jahr fehlt oder ist keine Jahreszahl');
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
    prognosejahre,
    stichtag,
    ahvIvRente,
    pkRente,
    uebrigesReinvermoegen,
    hausNetto,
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
  };
}

function berechneZeile(kontext, jahr) {
  const {
    eingabe,
    kantonModell,
    heimJahr,
    uebertragungJahr,
    stichtag,
    ahvIvRente,
    pkRente,
    uebrigesReinvermoegen,
    hausNetto,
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
  } = kontext;

  // Eigentum besteht, bis die Übertragung (Erbfall: Todesjahr) im Jahresraster
  // wirksam wird (FR-004). Bewohnung endet mit dem Heimeintrittsjahr (E9,
  // gepinnte Jahresraster-Annahme C-001).
  const eigentuemer = jahr < uebertragungJahr;
  const bewohnt = selbstbewohnt && eigentuemer && jahr < heimJahr;

  // Art. 9a Abs. 2 ELG: bewohnte eigene Liegenschaft zählt nicht zum
  // Reinvermögen der Schwelle; die Hypothek darauf bleibt ausser Acht
  // (Art. 2 Abs. 1 ELV). Sonst zählt die Liegenschaft netto (nach Hypothek).
  const hausInSchwelle = eigentuemer && !bewohnt;
  const schwelleVermoegen =
    uebrigesReinvermoegen + (hausInSchwelle ? hausNetto : 0);
  const anspruchVoraussetzung = schwelleVermoegen < schwelle;

  // Art. 11 Abs. 1 lit. c ELG: bewohnte eigene Liegenschaft nur mit dem
  // CHF 112 500 übersteigenden Netto-Wert; unbewohnt oder nach Übertragung
  // entsprechend voll bzw. gar nicht.
  let hausVerzehrAnteil = 0;
  if (eigentuemer && bewohnt) {
    hausVerzehrAnteil = Math.max(0, hausNetto - liegenschaftFreibetrag);
  } else if (eigentuemer) {
    hausVerzehrAnteil = hausNetto;
  }
  const vermoegenFuerVerzehr = uebrigesReinvermoegen + hausVerzehrAnteil;

  let verzehr = 0;
  let verzehrBasis = 0;
  let verzehrGrund = null;
  let elAnspruch = 0;
  if (anspruchVoraussetzung) {
    verzehrBasis = Math.max(0, vermoegenFuerVerzehr - freibetrag);
    verzehr = verzehrBasis * verzehrFaktor;
    const einnahmen = renten + verzehr;
    elAnspruch = Math.max(0, ausgabenGesamt - einnahmen);
  } else {
    verzehrGrund =
      'Kein Anspruch: Reinvermögen erreicht die Vermögensschwelle (Art. 9a ELG); Verzehr und EL nicht berechnet.';
  }
  const einnahmenGesamt = renten + verzehr;

  let vermoegenQuelle;
  let vermoegenStand;
  if (!eigentuemer) {
    vermoegenQuelle =
      'Eingabe Reinvermögen ohne Liegenschaft (kein Eigentum, FR-004)';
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
      'Eingabe Reinvermögen ohne Liegenschaft (kein Eigentum, FR-004)';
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
    tagestaxeAnrechenbar: wertMitProvenance(
      tagestaxeAnrechenbar,
      tagestaxeHoechst.quelle,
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
      tagestaxeHoechst.quelle,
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
 * @returns {object} EL-Zeile mit Provenance je Wert
 */
export function berechneELJahr({
  eingabe,
  kantonModell,
  bundModell,
  jahr,
  heimTagestaxeChfTag,
}) {
  if (!Number.isInteger(jahr)) {
    throw new Error('jahr muss eine ganze Jahreszahl sein');
  }
  const kontext = vorbereiten({
    eingabe,
    kantonModell,
    bundModell,
    heimTagestaxeChfTag,
  });
  return berechneZeile(kontext, jahr);
}

/**
 * Berechnet den EL-Anspruch je Jahr ab Heimeintritt über `prognosejahre`.
 *
 * @param {object} argumente
 * @param {object} argumente.eingabe Normalisierte Eingabe (§4.1)
 * @param {object} argumente.kantonModell Geladenes Kantonsmodell
 * @param {object} argumente.bundModell Geladenes Bundesmodell
 * @param {number} [argumente.heimTagestaxeChfTag] Vom Heim verrechnete Tagestaxe
 *   (optional; ohne Angabe wird der kantonale Höchstbetrag anrechenbar)
 * @returns {{ reihe: object[], kumuliert: object, hinweise: object[] }}
 */
export function berechneEL({
  eingabe,
  kantonModell,
  bundModell,
  heimTagestaxeChfTag,
}) {
  const kontext = vorbereiten({
    eingabe,
    kantonModell,
    bundModell,
    heimTagestaxeChfTag,
  });
  const {
    heimJahr,
    prognosejahre,
    summenStand,
    fristMonate,
    fristQuelle,
    fristStand,
    eingabe: eingabeKontext,
  } = kontext;

  const reihe = [];
  let kumuliertEl = 0;

  for (let index = 0; index < prognosejahre; index += 1) {
    const jahr = heimJahr + index;
    const zeile = berechneZeile(kontext, jahr);
    kumuliertEl += zeile.elAnspruch.wert;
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
