// public/src/engines/transfer.js — Einmalige Steuern und Abgaben je Übertragungsweg:
// Erb-/Schenkungssteuer, steuerbare Zuwendung der gemischten Schenkung,
// Handänderungssteuer, Notariats-/Grundbuchgebühren und Grundstückgewinnsteuer-Aufschub
// (FR-008, FR-009, FR-010; Design §3, §4.2, §10).
//
// Reine Funktion, DOM-frei und in Node importierbar. Jeder Ergebniswert ist als
// { wert, quelle, stand } ausgegeben (FR-017/NFR-002-Grundlage). Ungerundet
// gerechnet; die Anzeige rundet auf ganze Franken (C-004).
//
// Handänderungssteuer BE: Bemessungsgrundlage ist nach Art. 6 HStG BE (belex 215.326.2)
// die Gegenleistung, nicht der amtliche Wert. In be.json als `bemessung` verankert.
// ZH-Gebühren: Beurkundung und Grundbuch je 1 ‰ des Verkehrswerts (NotGebV ZH,
// Anhang Ziff. 1.1.1/2.2.1 i.V.m. § 6), min. CHF 100. In zh.json verankert.

import {
  istZahl,
  pruefeParameter,
  verlangeText,
  verlangeZahl,
  wertMitProvenance,
} from '../parameter.js';

function massgebenderWert(bemessung, liegenschaft, feldname) {
  if (typeof bemessung !== 'string') {
    throw new TypeError(`Bemessung für ${feldname} fehlt`);
  }
  const rein = bemessung.replace(/^differenz-/, '');
  if (rein === 'verkehrswert' || bemessung === 'volle-differenz') {
    return verlangeZahl(
      liegenschaft.verkehrswertChf,
      `liegenschaft.verkehrswertChf (${feldname})`,
    );
  }
  if (rein === 'amtlicher-wert' || rein === 'steuerwert') {
    return verlangeZahl(
      liegenschaft.steuerwertChf,
      `liegenschaft.steuerwertChf (${feldname})`,
    );
  }
  throw new TypeError(`Unbekannte Bemessung «${bemessung}» für ${feldname}`);
}

/**
 * Berechnet die einmaligen Steuern und Abgaben für einen Übertragungsweg.
 * @param {object} eingabe Normalisiertes Eingabeobjekt (Design §4.1).
 * @param {object} kantonModell Geladenes Kantonsmodell (be.json/zh.json).
 * @returns {object} Ergebnis mit Provenance je Wert.
 */
export function berechneTransfer(eingabe, kantonModell) {
  if (!eingabe || typeof eingabe !== 'object') {
    throw new TypeError('eingabe muss ein Objekt sein');
  }
  if (!kantonModell || typeof kantonModell !== 'object') {
    throw new TypeError('kantonModell muss ein Objekt sein');
  }
  const parameter = kantonModell.parameter;
  if (!parameter || typeof parameter !== 'object') {
    throw new TypeError('kantonModell.parameter fehlt');
  }

  const weg = eingabe.weg;
  const liegenschaft = eingabe.liegenschaft ?? {};
  const stichtag = verlangeText(kantonModell.stichtag, 'kantonModell.stichtag');
  const verkehrswertChf = istZahl(liegenschaft.verkehrswertChf)
    ? liegenschaft.verkehrswertChf
    : 0;
  const hypothekChf = istZahl(liegenschaft.hypothekChf)
    ? liegenschaft.hypothekChf
    : 0;
  const hausNetto = Math.max(0, verkehrswertChf - hypothekChf);
  const gegenleistung = verlangeZahl(
    eingabe.uebertragung?.gegenleistungChf ?? 0,
    'uebertragung.gegenleistungChf',
  );

  const erbParam = pruefeParameter(parameter.erbSchenkungsSteuer, 'erbSchenkungsSteuer');
  const gemParam = pruefeParameter(parameter.gemischteSchenkung, 'gemischteSchenkung');
  const handParam = pruefeParameter(parameter.handaenderungssteuer, 'handaenderungssteuer');
  const ggstParam = pruefeParameter(
    parameter.grundstueckgewinnsteuer,
    'grundstueckgewinnsteuer',
  );

  const hinweise = [];
  const merkeHinweis = (text, quelle, stand) => {
    if (typeof text === 'string' && text.trim() !== '') {
      hinweise.push({ text, quelle, stand });
    }
  };

  // Erb- und Schenkungssteuer: V1-Konstellation ist das direkte Kind (E2).
  const erbBemessung = erbParam.bemessung ?? 'amtlicher-wert';
  const erbWert = massgebenderWert(erbBemessung, liegenschaft, 'erbSchenkungsSteuer');
  if (erbParam.nachkommenBefreit !== true) {
    throw new Error(
      'Erb-/Schenkungssteuer für nicht befreite Empfänger ist im V1-Modell nicht parametriert',
    );
  }
  const erbSchenkungsSteuer = wertMitProvenance(
    0,
    erbParam.quelle,
    erbParam.stand,
    {
      befreit: true,
      begruendung:
        'Direkte Nachkommen sind von der Erb- und Schenkungssteuer befreit (V1-Konstellation).',
    },
  );

  // Gemischte Schenkung und steuerbare Zuwendung.
  let gemischteSchenkung = null;
  let steuerbareZuwendung;

  if (weg === 'gemischte-schenkung') {
    const basis = massgebenderWert(
      gemParam.bemessung,
      liegenschaft,
      'gemischteSchenkung',
    );
    const differenz = Math.max(0, basis - gegenleistung);
    const differenzProzent = basis > 0 ? (differenz * 100) / basis : 0;

    let bejaht;
    let zuwendung;
    let vermutungProzent = null;
    let vermutungGreift = null;
    let gemHinweis = null;

    if (
      gemParam.bemessung === 'differenz-amtlicher-wert' ||
      gemParam.bemessung === 'differenz-steuerwert'
    ) {
      // BE: gemischte Schenkung bejaht bei Gegenleistung bis höchstens amtlichem Wert.
      bejaht = gegenleistung <= basis;
      zuwendung = bejaht ? differenz : 0;
      if (!bejaht) {
        gemHinweis =
          'Gemischte Schenkung verneint: entgeltlicher Erwerb — Gegenleistung übersteigt den amtlichen Wert; Differenz 0.';
      }
    } else {
      // ZH: nicht gedeckte Differenz zum Verkehrswert; Vermutung ab der
      // im Kantonsmodell verankerten Schwelle (zh.json: vermutungProzent).
      const schwelle = verlangeZahl(
        gemParam.vermutungProzent,
        'gemischteSchenkung.vermutungProzent',
      );
      vermutungProzent = schwelle;
      vermutungGreift = differenzProzent >= schwelle;
      bejaht = vermutungGreift;
      zuwendung = bejaht ? differenz : 0;
      if (!bejaht) {
        gemHinweis = `Gemischte Schenkung verneint: Hinweis entgeltlicher Kauf — Differenz unter ${schwelle} %, Bemessung nach Verkehrswert.`;
      }
    }

    gemischteSchenkung = {
      bejaht: wertMitProvenance(bejaht, gemParam.quelle, gemParam.stand),
      differenz: wertMitProvenance(differenz, gemParam.quelle, gemParam.stand),
      differenzProzent: wertMitProvenance(
        differenzProzent,
        gemParam.quelle,
        gemParam.stand,
      ),
      vermutungProzent:
        vermutungProzent === null
          ? null
          : wertMitProvenance(
              vermutungProzent,
              gemParam.quelle,
              gemParam.stand,
            ),
      vermutungGreift:
        vermutungGreift === null
          ? null
          : wertMitProvenance(
              vermutungGreift,
              gemParam.quelle,
              gemParam.stand,
            ),
      hinweis: gemHinweis,
    };
    if (gemHinweis) merkeHinweis(gemHinweis, gemParam.quelle, gemParam.stand);
    steuerbareZuwendung = wertMitProvenance(
      zuwendung,
      gemParam.quelle,
      gemParam.stand,
    );
  } else {
    steuerbareZuwendung = wertMitProvenance(
      erbWert,
      erbParam.quelle,
      erbParam.stand,
    );
  }

  const entgeltlich =
    weg === 'gemischte-schenkung' && gemischteSchenkung?.bejaht?.wert === false;

  // Handänderungssteuer.
  let handaenderungssteuer;
  if (handParam.erhoben === false) {
    handaenderungssteuer = wertMitProvenance(
      0,
      handParam.quelle,
      handParam.stand,
      {
        erhoben: false,
        begruendung: 'Keine Handänderungssteuer im Kanton.',
      },
    );
  } else {
    let befreit = false;
    let begruendung = '';
    if (weg === 'erbfall' && handParam.erbgangBefreit === true) {
      befreit = true;
      begruendung = 'Der Erbgang ist von der Handänderungssteuer befreit.';
    } else if (weg === 'schenkung' && handParam.nachkommenBefreit === true) {
      befreit = true;
      begruendung = 'Die Schenkung an Nachkommen ist von der Handänderungssteuer befreit.';
    } else if (
      weg === 'gemischte-schenkung' &&
      gemischteSchenkung?.bejaht?.wert === true &&
      handParam.nachkommenBefreit === true
    ) {
      befreit = true;
      begruendung =
        'Die gemischte Schenkung an Nachkommen ist von der Handänderungssteuer befreit.';
    }

    if (befreit) {
      handaenderungssteuer = wertMitProvenance(
        0,
        handParam.quelle,
        handParam.stand,
        { befreit: true, begruendung },
      );
    } else {
      const bemessungHand = handParam.bemessung ?? 'gegenleistung';
      const basisHand =
        bemessungHand === 'gegenleistung'
          ? gegenleistung
          : massgebenderWert(bemessungHand, liegenschaft, 'handaenderungssteuer');
      const satz = verlangeZahl(
        handParam.satzProzent,
        'handaenderungssteuer.satzProzent',
      );
      handaenderungssteuer = wertMitProvenance(
        (basisHand * satz) / 100,
        handParam.quelle,
        handParam.stand,
        { befreit: false },
      );
    }
  }

  // Notariats- und Grundbuchgebühren (ZH; nicht im Erbfall angesetzt, Testdesign T4.6).
  let notariatsgebuehr = null;
  let grundbuchgebuehr = null;
  if (istZahl(handParam.gebuehrenPromille)) {
    const promille = verlangeZahl(
      handParam.gebuehrenPromille,
      'handaenderungssteuer.gebuehrenPromille',
    );
    const minimum = verlangeZahl(
      handParam.gebuehrenMinimumChf,
      'handaenderungssteuer.gebuehrenMinimumChf',
    );
    let gebuehr = 0;
    if (weg !== 'erbfall') {
      const bemessungGebuehr = handParam.bemessung ?? 'verkehrswert';
      const basisGebuehr =
        bemessungGebuehr === 'gegenleistung'
          ? gegenleistung
          : massgebenderWert(
              bemessungGebuehr,
              liegenschaft,
              'handaenderungssteuer.gebuehren',
            );
      gebuehr = Math.max(minimum, (basisGebuehr * promille) / 1000);
    }
    const gebuehrBegruendung =
      weg === 'erbfall'
        ? 'Erbfall: keine Notariats-/Grundbuchgebühr angesetzt.'
        : `Gebühr nach NotGebV ZH (${promille} ‰ des Verkehrswerts, min. CHF ${minimum}).`;
    notariatsgebuehr = wertMitProvenance(
      gebuehr,
      handParam.quelle,
      handParam.stand,
      {
        begruendung: `Notariatsgebühr (Beurkundung): ${gebuehrBegruendung}`,
      },
    );
    grundbuchgebuehr = wertMitProvenance(
      gebuehr,
      handParam.quelle,
      handParam.stand,
      {
        begruendung: `Grundbuchgebühr (Eintrag): ${gebuehrBegruendung}`,
      },
    );
  }

  // Grundstückgewinnsteuer-Aufschub.
  let aufschubArt;
  let ggstHinweis;
  let latenteSteuerHinweis = null;
  if (entgeltlich) {
    aufschubArt = 'keiner';
    ggstHinweis =
      'Im vollen Verkauf (entgeltlicher Erwerb) wird die Grundstückgewinnsteuer nicht aufgeschoben; die Steuerfolgen sind ausserhalb des V1-Kerns im Einzelfall zu prüfen.';
  } else {
    aufschubArt = ggstParam.aufschub;
    if (aufschubArt === 'vollstaendig') {
      ggstHinweis =
        'Grundstückgewinnsteuer vollständig aufgeschoben (BGer 9C_271/2025, BGE 152 II 437).';
      latenteSteuerHinweis =
        'Hinweis: Die latente Grundstückgewinnsteuer geht auf den Erwerber über.';
    } else if (aufschubArt === 'teilweise') {
      ggstHinweis = 'Grundstückgewinnsteuer teilweise aufgeschoben.';
      latenteSteuerHinweis =
        'Hinweis: Die latente Grundstückgewinnsteuer geht anteilig auf den Erwerber über.';
    } else {
      ggstHinweis = 'Kein Aufschub der Grundstückgewinnsteuer.';
    }
  }
  if (ggstHinweis) merkeHinweis(ggstHinweis, ggstParam.quelle, ggstParam.stand);
  if (latenteSteuerHinweis) {
    merkeHinweis(latenteSteuerHinweis, ggstParam.quelle, ggstParam.stand);
  }

  return {
    kanton: kantonModell.kanton,
    weg,
    // Liegenschaft-Basis der Berechnung (Kennzahlen 2–3): Verkehrswert,
    // Hypothek und der Hausgegenwert bei lebzeitiger Übertragung.
    verkehrswert: wertMitProvenance(
      verkehrswertChf,
      'Eingabe: Verkehrswert der Liegenschaft im Zeitpunkt der Übertragung (FR-016)',
      stichtag,
    ),
    hypothek: wertMitProvenance(
      hypothekChf,
      'Eingabe: allfällige Hypothek auf der Liegenschaft (FR-016)',
      stichtag,
    ),
    hausgegenwert: wertMitProvenance(
      weg === 'erbfall' ? 0 : hausNetto,
      weg === 'erbfall'
        ? 'Hausgegenwert 0: im Erbfall liegt das Haus im Nachlass (FR-015)'
        : `Hausgegenwert bei lebzeitiger Übertragung: Verkehrswert ` +
          `${Math.round(verkehrswertChf)} − Hypothek ${Math.round(hypothekChf)} (FR-015)`,
      stichtag,
    ),
    erbSchenkungsSteuer,
    steuerbareZuwendung,
    gemischteSchenkung,
    handaenderungssteuer,
    notariatsgebuehr,
    grundbuchgebuehr,
    grundstueckgewinnsteuer: {
      aufschub: wertMitProvenance(
        aufschubArt,
        ggstParam.quelle,
        ggstParam.stand,
      ),
      hinweis: ggstHinweis,
      latenteSteuerHinweis,
    },
    hinweise,
  };
}
