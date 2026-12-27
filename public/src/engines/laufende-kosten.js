// public/src/engines/laufende-kosten.js — Laufende Kosten je Jahr und Eigentümer
// (FR-011, E6, E3, C-002, C-004, C-001). DOM-frei und in Node importierbar.
//
// Reine Funktion: Eingabe (§4.1) + Kantonsmodell + Bundesmodell → Jahresreihe ab
// Heimeintritt über `annahmen.prognosejahre` Jahre, mit Eigentümerwechsel am
// besitzwechselJahr (Schenkung: Übertragungsjahr; Erbfall: Erbjahr) und
// Wohnrechts-Variante (E3). Jeder Ergebniswert trägt
// `{ wert, quelle, stand }`; gerundet wird erst in der Anzeige (C-004).

import {
  istZahl,
  spaetesterStand,
  verlangeText,
  verlangeZahl,
  wertMitProvenance,
} from '../parameter.js';

export const EIGENTUEMER = Object.freeze({
  ELTERNTEIL: 'elternteil',
  KIND: 'kind',
});

// Basis der Steuer auf die Liegenschaft. "amtlicher-wert" entspricht in BE dem
// Steuerwert (Art. 52 StG BE; SV BE: «Der amtliche Wert bildet den
// Vermögenssteuerwert eines Grundstücks»). Die Basis ist je Kantonsmodell als
// Parameter verankert (`liegenschaftssteuer.basis`, `vermoegenssteuerGrenzsatz.basis`).
function basisWert(basis, liegenschaft) {
  const verkehrswert = verlangeZahl(
    liegenschaft?.verkehrswertChf,
    'liegenschaft.verkehrswertChf',
  );
  const steuerwert = verlangeZahl(
    liegenschaft?.steuerwertChf,
    'liegenschaft.steuerwertChf',
  );
  const hypothek = istZahl(liegenschaft?.hypothekChf)
    ? liegenschaft.hypothekChf
    : 0;

  switch (basis) {
    case 'verkehrswert':
      return verkehrswert;
    case 'steuerwert':
    case 'amtlicher-wert':
      return steuerwert;
    case 'verkehrswert-minus-hypothek':
      return Math.max(0, verkehrswert - hypothek);
    case 'steuerwert-minus-hypothek':
    case 'amtlicher-wert-minus-hypothek':
      return Math.max(0, steuerwert - hypothek);
    default:
      throw new Error(`Unbekannte Steuerbasis «${basis}»`);
  }
}

function jahresEndeAb(bundModell) {
  const ende = bundModell?.parameter?.eigenmietwertEnde;
  verlangeText(ende?.quelle, 'eigenmietwertEnde.quelle');
  verlangeText(ende?.stand, 'eigenmietwertEnde.stand');
  if (typeof ende?.datum !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(ende.datum)) {
    throw new Error('Parameter eigenmietwertEnde.datum fehlt oder ist ungültig');
  }
  return {
    jahr: Number(ende.datum.slice(0, 4)),
    datum: ende.datum,
    quelle: ende.quelle,
    stand: ende.stand,
  };
}

function aktuellerEigentuemer(jahr, besitzwechselJahr) {
  return jahr >= besitzwechselJahr ? EIGENTUEMER.KIND : EIGENTUEMER.ELTERNTEIL;
}

/**
 * Berechnet die laufenden Kosten je Jahr und Eigentümer.
 *
 * @param {object} argumente
 * @param {object} argumente.eingabe Normalisierte Eingabe (§4.1)
 * @param {object} argumente.kantonModell Geladenes Kantonsmodell
 * @param {object} argumente.bundModell Geladenes Bundesmodell
 * @returns {{ reihe: object[], kumuliert: object }}
 */
export function berechneLaufendeKosten({ eingabe, kantonModell, bundModell }) {
  if (!eingabe || !kantonModell || !bundModell) {
    throw new TypeError('eingabe, kantonModell und bundModell sind erforderlich');
  }
  const liegenschaft = eingabe.liegenschaft;
  const uebertragungJahr = eingabe.uebertragung?.jahr;
  const heimJahr = eingabe.heimEintritt?.jahr;
  const prognosejahre = eingabe.annahmen?.prognosejahre;
  if (!Number.isInteger(uebertragungJahr)) {
    throw new Error('uebertragung.jahr fehlt oder ist keine Jahreszahl');
  }
  // Eigentumswechsel: bei Schenkung am Übertragungsjahr, im Erbfall am
  // Erbjahr (`erbfall.jahr`, E11).
  const besitzwechselJahr =
    eingabe.weg === 'erbfall' ? eingabe.erbfall?.jahr : uebertragungJahr;
  if (!Number.isInteger(besitzwechselJahr)) {
    throw new Error('erbfall.jahr/uebertragung.jahr fehlt oder ist keine Jahreszahl');
  }
  if (!Number.isInteger(heimJahr)) {
    throw new Error('heimEintritt.jahr fehlt oder ist keine Jahreszahl');
  }
  if (!Number.isInteger(prognosejahre) || prognosejahre < 1) {
    throw new Error('annahmen.prognosejahre muss mindestens 1 betragen');
  }

  const kantonParameter = kantonModell.parameter ?? {};
  const bundParameter = bundModell.parameter ?? {};

  // Liegenschaftssteuer
  const liegSt = kantonParameter.liegenschaftssteuer;
  verlangeText(liegSt?.quelle, 'liegenschaftssteuer.quelle');
  verlangeText(liegSt?.stand, 'liegenschaftssteuer.stand');
  let liegStWert = 0;
  if (liegSt.status !== 'keine') {
    const promille = verlangeZahl(
      liegSt.annahmePromille,
      'liegenschaftssteuer.annahmePromille',
    );
    liegStWert = (promille / 1000) * basisWert(liegSt.basis, liegenschaft);
  }

  // Vermögenssteuer-Effekt (Grenzsatz-Modell)
  const vst = kantonParameter.vermoegenssteuerGrenzsatz;
  verlangeText(vst?.quelle, 'vermoegenssteuerGrenzsatz.quelle');
  verlangeText(vst?.stand, 'vermoegenssteuerGrenzsatz.stand');
  if (!liegSt || !vst) throw new Error('Kantonsmodell unvollständig');
  const vstPromille = verlangeZahl(
    vst.promille,
    'vermoegenssteuerGrenzsatz.promille',
  );
  const vstWert = (vstPromille / 1000) * basisWert(vst.basis, liegenschaft);

  // Eigenmietwert-Effekt bis zur Modellgrenze (C-002)
  const em = bundParameter.eigenmietwertProzentsatz;
  verlangeText(em?.quelle, 'eigenmietwertProzentsatz.quelle');
  verlangeText(em?.stand, 'eigenmietwertProzentsatz.stand');
  const emProzent = verlangeZahl(em?.prozent, 'eigenmietwertProzentsatz.prozent');
  const emGrenzsteuersatz = verlangeZahl(
    em?.grenzsteuersatzProzent,
    'eigenmietwertProzentsatz.grenzsteuersatzProzent',
  );
  const emBasis = basisWert(em.basis ?? 'verkehrswert', liegenschaft);
  const emJahresWert = (emProzent / 100) * emBasis * (emGrenzsteuersatz / 100);
  const emEnde = jahresEndeAb(bundModell);

  // Unterhalts-/Versicherungspauschale
  const pauschale = bundParameter.unterhaltsVersicherungsPauschale;
  verlangeText(pauschale?.quelle, 'unterhaltsVersicherungsPauschale.quelle');
  verlangeText(pauschale?.stand, 'unterhaltsVersicherungsPauschale.stand');
  const pauschaleWert = verlangeZahl(
    pauschale?.chfJahr,
    'unterhaltsVersicherungsPauschale.chfJahr',
  );

  const wohnrechtVorbehalten =
    (eingabe.weg === 'schenkung' || eingabe.weg === 'gemischte-schenkung') &&
    eingabe.nutzung?.wohnrecht === 'wohnrecht-oder-niessbrauch';

  const reihe = [];
  const kumuliertSummen = {
    [EIGENTUEMER.ELTERNTEIL]: 0,
    [EIGENTUEMER.KIND]: 0,
  };
  // Kumulierte Komponenten für den Berechnungs-Ausweis (FR-011): Reihenfolge
  // wie im zeile-Komponenten-Array.
  const komponentenKumuliert = [0, 0, 0, 0];
  const formatiereKumulat = (kennzahl) =>
    `Liegenschaftssteuer ${Math.round(komponentenKumuliert[0])} + ` +
    `Vermögenssteuer-Effekt ${Math.round(komponentenKumuliert[1])} + ` +
    `Eigenmietwert-Effekt ${Math.round(komponentenKumuliert[2])} + ` +
    `Unterhalt/Versicherung ${Math.round(komponentenKumuliert[3])} ` +
    `pro Jahr × ${prognosejahre} Jahre (FR-011, Werte gerundet)`;
  const staende = [
    liegSt.stand,
    vst.stand,
    em.stand,
    emEnde.stand,
    pauschale.stand,
  ];

  // Eigentümer-Zuordnung fix über das Fenster (Nutzerentscheidung):
  // massgebend ist der Eigentümer am Heimeintritt; ein Besitzwechsel
  // innerhalb des Prognosefensters ändert die Zuordnung nicht.
  const eigentuemerFix = aktuellerEigentuemer(heimJahr, besitzwechselJahr);

  for (let index = 0; index < prognosejahre; index += 1) {
    const jahr = heimJahr + index;
    const eigentuemer = eigentuemerFix;
    const eigenmietwertEntfaellt = jahr >= emEnde.jahr;
    const emEigentuemer = wohnrechtVorbehalten
      ? EIGENTUEMER.ELTERNTEIL
      : eigentuemer;

    const eigenmietwertEffekt = eigenmietwertEntfaellt
      ? wertMitProvenance(
          0,
          emEnde.quelle,
          emEnde.stand,
          { eigentuemer: emEigentuemer },
        )
      : wertMitProvenance(emJahresWert, em.quelle, em.stand, {
          eigentuemer: emEigentuemer,
        });

    const zeile = {
      jahr,
      eigentuemer,
      liegenschaftssteuer: wertMitProvenance(
        liegStWert,
        liegSt.quelle,
        liegSt.stand,
        { eigentuemer },
      ),
      vermoegenssteuerEffekt: wertMitProvenance(vstWert, vst.quelle, vst.stand, {
        eigentuemer,
      }),
      eigenmietwertEffekt,
      unterhaltsVersicherung: wertMitProvenance(
        pauschaleWert,
        pauschale.quelle,
        pauschale.stand,
        { eigentuemer },
      ),
      gesamt: null,
      kennzeichnung: eigenmietwertEntfaellt
        ? {
            art: 'modellgrenze-eigenmietwert',
            text:
              `Modellgrenze C-002: Eigenmietwert-Effekt entfällt ab ` +
              `${emEnde.datum} (1.1.${emEnde.jahr}).`,
            quelle: emEnde.quelle,
            stand: emEnde.stand,
          }
        : null,
    };

    const komponenten = [
      zeile.liegenschaftssteuer,
      zeile.vermoegenssteuerEffekt,
      zeile.eigenmietwertEffekt,
      zeile.unterhaltsVersicherung,
    ];
    let summe = 0;
    komponenten.forEach((komponente, index) => {
      summe += komponente.wert;
      kumuliertSummen[komponente.eigentuemer] += komponente.wert;
      komponentenKumuliert[index] += komponente.wert;
    });
    zeile.gesamt = wertMitProvenance(
      summe,
      'Summe der Komponenten (FR-011)',
      spaetesterStand(staende),
    );
    reihe.push(zeile);
  }

  const kumuliert = {
    [EIGENTUEMER.ELTERNTEIL]: wertMitProvenance(
      kumuliertSummen[EIGENTUEMER.ELTERNTEIL],
      `Summe der Jahreswerte je Eigentümer: ${formatiereKumulat()}`,
      spaetesterStand(staende),
    ),
    [EIGENTUEMER.KIND]: wertMitProvenance(
      kumuliertSummen[EIGENTUEMER.KIND],
      `Summe der Jahreswerte je Eigentümer: ${formatiereKumulat()}`,
      spaetesterStand(staende),
    ),
    gesamt: wertMitProvenance(
      kumuliertSummen[EIGENTUEMER.ELTERNTEIL] +
        kumuliertSummen[EIGENTUEMER.KIND],
      `Summe der Jahreswerte: ${formatiereKumulat()}`,
      spaetesterStand(staende),
    ),
  };

  return { reihe, kumuliert };
}
