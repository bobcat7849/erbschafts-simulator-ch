// public/src/engines/pflegeheim.js — Heimkosten-Aufschlüsselung je Pflegestufe:
// OKP-Plateau, anerkannte Pflegekosten (Modellfaktor), Eigenanteil (20 %,
// gedeckelt auf CHF 23.00/Tag), Restfinanzierung und Hotellerie-/Betreuungstaxe
// (FR-012, E7, design.md §4.3/§10). DOM-frei und in Node importierbar.
//
// Reine Funktion. Jeder Ergebniswert trägt `{ wert, quelle, stand }`; gerundet
// wird erst in der Anzeige (C-004).

const EIGENANTEIL_ANTEIL = 0.2;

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

/**
 * Berechnet die Tageskosten-Aufschlüsselung des Pflegeheims für die gewählte
 * Pflegestufe. Die Hotellerie-/Betreuungstaxe trägt der Bewohner voll.
 *
 * @param {object} argumente
 * @param {object} argumente.eingabe Normalisierte Eingabe (§4.1)
 * @param {object} argumente.bundModell Geladenes Bundesmodell
 * @returns {object} Aufschlüsselung mit Provenance je Wert
 */
export function berechnePflegeheim({ eingabe, bundModell }) {
  if (!eingabe || !bundModell) {
    throw new TypeError('eingabe und bundModell sind erforderlich');
  }
  const stichtag = verlangeText(bundModell.stichtag, 'bundModell.stichtag');
  const bundParameter = bundModell.parameter ?? {};

  const pflegestufe = eingabe.annahmen?.pflegestufe;
  if (!Number.isInteger(pflegestufe) || pflegestufe < 1 || pflegestufe > 12) {
    throw new Error('annahmen.pflegestufe muss eine ganze Zahl von 1 bis 12 sein');
  }

  const okpParam = pruefeParameter(
    bundParameter.okpPlateaus,
    'okpPlateaus',
  );
  const werte = okpParam.werteChfTag;
  if (!Array.isArray(werte) || werte.length !== 12) {
    throw new Error('Parameter okpPlateaus.werteChfTag: 12 Werte erforderlich');
  }
  werte.forEach((wert, index) => {
    verlangeZahl(wert, `okpPlateaus.werteChfTag[${index}]`);
  });
  const okpBeitrag = werte[pflegestufe - 1];

  const deckelParam = pruefeParameter(
    bundParameter.eigenanteilMaxChfTag,
    'eigenanteilMaxChfTag',
  );
  const deckel = verlangeZahl(
    deckelParam.chfTag,
    'eigenanteilMaxChfTag.chfTag',
  );

  const faktorParam = pruefeParameter(
    bundParameter.anerkanntePflegekostenFaktor,
    'anerkanntePflegekostenFaktor',
  );
  const faktor = verlangeZahl(
    faktorParam.faktor,
    'anerkanntePflegekostenFaktor.faktor',
  );

  const hotellerie = verlangeZahl(
    eingabe.annahmen?.hotellerieBetreuungChfTag,
    'annahmen.hotellerieBetreuungChfTag',
  );

  const anerkanntePflegekosten = faktor * okpBeitrag;
  const eigenanteilUngedeckelt = EIGENANTEIL_ANTEIL * okpBeitrag;
  const eigenanteil = Math.min(eigenanteilUngedeckelt, deckel);
  const deckelGreift = eigenanteilUngedeckelt > deckel;
  const restfinanzierung = Math.max(
    0,
    anerkanntePflegekosten - okpBeitrag - eigenanteil,
  );

  const staende = [okpParam.stand, deckelParam.stand, faktorParam.stand, stichtag];

  return {
    pflegestufe,
    okpBeitrag: wertMitProvenance(
      okpBeitrag,
      okpParam.quelle,
      okpParam.stand,
      { stufe: pflegestufe },
    ),
    anerkanntePflegekosten: wertMitProvenance(
      anerkanntePflegekosten,
      faktorParam.quelle,
      faktorParam.stand,
      {
        faktor,
        annahme: faktorParam.annahme === true,
      },
    ),
    eigenanteil: wertMitProvenance(
      eigenanteil,
      deckelParam.quelle,
      deckelParam.stand,
      {
        anteilProzent: EIGENANTEIL_ANTEIL * 100,
        ungedeckelt: eigenanteilUngedeckelt,
        deckel,
        gedeckelt: deckelGreift,
      },
    ),
    restfinanzierung: wertMitProvenance(
      restfinanzierung,
      'Restfinanzierung: anerkannte Pflegekosten − OKP-Beitrag − Eigenanteil (FR-012)',
      spaetesterStand(staende),
    ),
    hotellerieBetreuung: wertMitProvenance(
      hotellerie,
      'Eingabe: Annahme Hotellerie-/Betreuungstaxe (FR-016); voll zulasten des Bewohners',
      stichtag,
      { zulastenBewohner: true },
    ),
  };
}
