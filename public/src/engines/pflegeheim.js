// public/src/engines/pflegeheim.js — Heimkosten-Aufschlüsselung je Pflegestufe:
// OKP-Plateau, anerkannte Pflegekosten (Modellfaktor), Eigenanteil (20 %,
// gedeckelt auf CHF 23.00/Tag), Restfinanzierung und Hotellerie-/Betreuungstaxe
// (FR-012, E7, design.md §4.3/§10). DOM-frei und in Node importierbar.
//
// Reine Funktion. Jeder Ergebniswert trägt `{ wert, quelle, stand }`; gerundet
// wird erst in der Anzeige (C-004).

import {
  pruefeParameter,
  spaetesterStand,
  verlangeText,
  verlangeZahl,
  wertMitProvenance,
} from '../parameter.js';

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

  const anteilParam = pruefeParameter(
    bundParameter.eigenanteilAnteil,
    'eigenanteilAnteil',
  );
  const eigenanteilAnteil = verlangeZahl(
    anteilParam.anteil,
    'eigenanteilAnteil.anteil',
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
  const eigenanteilUngedeckelt = eigenanteilAnteil * okpBeitrag;
  const eigenanteil = Math.min(eigenanteilUngedeckelt, deckel);
  const deckelGreift = eigenanteilUngedeckelt > deckel;
  const restfinanzierung = Math.max(
    0,
    anerkanntePflegekosten - okpBeitrag - eigenanteil,
  );

  const staende = [
    okpParam.stand,
    deckelParam.stand,
    anteilParam.stand,
    faktorParam.stand,
    stichtag,
  ];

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
        anteilProzent: eigenanteilAnteil * 100,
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
    // Totale zulasten des Bewohners (Eigenanteil + Hotellerie/
    // Betreuung); Quelle-Text trägt die Zahlen (C-004: rundet erst in
    // der Anzeige, hier gerundet auf ganze Franken).
    totalTag: wertMitProvenance(
      eigenanteil + hotellerie,
      `Heimkosten zulasten des Bewohners pro Tag: Eigenanteil ` +
        `${Math.round(eigenanteil)} + Hotellerie-/Betreuungstaxe ` +
        `${Math.round(hotellerie)}, Werte gerundet (FR-012)`,
      spaetesterStand([deckelParam.stand, stichtag]),
    ),
    totalJahr: wertMitProvenance(
      (eigenanteil + hotellerie) * 365,
      `Heimkosten zulasten des Bewohners pro Jahr: (Eigenanteil ` +
        `${Math.round(eigenanteil)} + Hotellerie-/Betreuungstaxe ` +
        `${Math.round(hotellerie)}) × 365 Tage, Werte gerundet (FR-012)`,
      spaetesterStand([deckelParam.stand, stichtag]),
    ),
  };
}
