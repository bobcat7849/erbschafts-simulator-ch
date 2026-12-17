// public/src/engines/prognose.js — Ereignisfolge, Jahresreihe ab Heimeintritt,
// Szenarienvergleich über die drei Übertragungswege (FR-004, FR-015, FR-016,
// E4, design.md §5) sowie die Endposition am Prognosezeitraum.
//
// Reine Funktion, DOM-frei und in Node importierbar. Die Fach-Engines sind
// zustandslos je Jahr; diese Datei ist der einzige Eigentümer der Ereignisfolge:
// - Jahresraster ab `heimEintritt.jahr` über `annahmen.prognosejahre` (Default 5)
// - Übertragung vor/nach Heimeintritt (das Eigentumsende steuert EL und Kosten)
// - Erbfall: das Todesjahr (`uebertragung.jahr`) beendet die Bewohner-Reihe;
//   Heimkosten und EL enden dort, Nachlass und EL-Rückerstattung werden im
//   Todesjahr fällig. Liegt der Tod vor dem Heimeintritt, entfallen Heimkosten
//   und Heim-EL; ausgewiesen wird der Nachlass-Mechanismus mit Hinweis.
// - Eigenmietwert-Strukturbruch 1.1.2029 wird aus der Jahresreihe durchgereicht
//   und gekennzeichnet (Modellgrenze C-002).
//
// Jeder Ergebniswert trägt `{ wert, quelle, stand }`; ungerundet gerechnet,
// gerundet wird erst in der Anzeige (C-004). Die Engines sind über die
// optionale `engines`-Schnittstelle injizierbar (Stubs im Testdesign).

import { STANDARD_PROGNOSEJAHRE } from '../eingabe.js';
import { berechneTransfer as standardTransfer } from './transfer.js';
import { berechneLaufendeKosten as standardLaufendeKosten } from './laufende-kosten.js';
import { berechnePflegeheim as standardPflegeheim } from './pflegeheim.js';
import { berechneEL as standardEL } from './el.js';
import { berechneBeteiligung as standardBeteiligung } from './beteiligung.js';

export const WEGE = ['erbfall', 'schenkung', 'gemischte-schenkung'];

export const WEG_LABEL = {
  erbfall: 'Erbfall',
  schenkung: 'Schenkung',
  'gemischte-schenkung': 'Gemischte Schenkung',
};

function istZahl(wert) {
  return typeof wert === 'number' && Number.isFinite(wert);
}

function verlangeText(wert, bezeichnung) {
  if (typeof wert !== 'string' || wert.trim().length === 0) {
    throw new Error(`Parameter ${bezeichnung}: quelle/stand fehlt`);
  }
  return wert;
}

function wertMitProvenance(wert, quelle, stand, extra = {}) {
  verlangeText(quelle, 'quelle');
  verlangeText(stand, 'stand');
  return { wert, quelle, stand, ...extra };
}

function spaetesterStand(staende, fallback) {
  const gueltig = staende.filter(
    (stand) => typeof stand === 'string' && stand.trim().length > 0,
  );
  if (gueltig.length === 0) return fallback;
  return gueltig.sort().at(-1);
}

function wertObjekt(wert, quelle, stand) {
  return wertMitProvenance(wert, quelle, stand);
}

function numerisch(objekt) {
  return istZahl(objekt?.wert) ? objekt.wert : 0;
}

/**
 * Berechnet die Jahresprognose und die Summen für einen Übertragungsweg.
 *
 * @param {object} argumente
 * @param {object} argumente.eingabe Normalisierte Eingabe (§4.1)
 * @param {object} argumente.kantonModell Geladenes Kantonsmodell
 * @param {object} argumente.bundModell Geladenes Bundesmodell
 * @param {object} [argumente.engines] Optionale Engine-Stubs (Testdesign)
 * @returns {object} Prognose mit Jahresreihe, Engine-Ergebnissen und Summen
 */
export function berechnePrognose({
  eingabe,
  kantonModell,
  bundModell,
  engines,
} = {}) {
  if (!eingabe || typeof eingabe !== 'object') {
    throw new TypeError('eingabe muss ein Objekt sein');
  }
  if (!kantonModell || typeof kantonModell !== 'object') {
    throw new TypeError('kantonModell muss ein Objekt sein');
  }
  if (!bundModell || typeof bundModell !== 'object') {
    throw new TypeError('bundModell muss ein Objekt sein');
  }

  const tf = engines?.berechneTransfer ?? standardTransfer;
  const lkFn = engines?.berechneLaufendeKosten ?? standardLaufendeKosten;
  const heimFn = engines?.berechnePflegeheim ?? standardPflegeheim;
  const elFn = engines?.berechneEL ?? standardEL;
  const betFn = engines?.berechneBeteiligung ?? standardBeteiligung;

  const weg = eingabe.weg;
  if (!WEGE.includes(weg)) {
    throw new Error(`Unbekannter Übertragungsweg «${weg}»`);
  }
  const heimJahr = eingabe.heimEintritt?.jahr;
  const uebertragungJahr = eingabe.uebertragung?.jahr;
  if (!Number.isInteger(heimJahr)) {
    throw new Error('heimEintritt.jahr fehlt oder ist keine Jahreszahl');
  }
  if (!Number.isInteger(uebertragungJahr)) {
    throw new Error('uebertragung.jahr fehlt oder ist keine Jahreszahl');
  }

  // E4/FR-016: Prognosejahre ab Heimeintritt, Default 5 Jahre.
  const prognosejahreRoh = eingabe.annahmen?.prognosejahre;
  const prognosejahre = Number.isInteger(prognosejahreRoh)
    ? prognosejahreRoh
    : STANDARD_PROGNOSEJAHRE;
  if (prognosejahre < 1) {
    throw new Error('annahmen.prognosejahre muss mindestens 1 betragen');
  }
  const eingabeEffektiv = {
    ...eingabe,
    annahmen: { ...(eingabe.annahmen ?? {}), prognosejahre },
  };

  const istErbfall = weg === 'erbfall';
  const todJahr = istErbfall ? uebertragungJahr : null;
  const erbfallVorEintritt = istErbfall && todJahr < heimJahr;
  const stichtag =
    typeof bundModell.stichtag === 'string'
      ? bundModell.stichtag
      : typeof kantonModell.stichtag === 'string'
        ? kantonModell.stichtag
        : '2026-01-01';

  // Einmalige Steuern und Abgaben (FR-010) aus der Transfer-Engine.
  const transfer = tf(eingabeEffektiv, kantonModell);
  const einmaligePositionen = [
    transfer.erbSchenkungsSteuer,
    transfer.handaenderungssteuer,
    transfer.notariatsgebuehr,
    transfer.grundbuchgebuehr,
  ].filter((objekt) => objekt && istZahl(objekt.wert));
  const einmaligeWert = einmaligePositionen.reduce(
    (summe, objekt) => summe + objekt.wert,
    0,
  );
  const einmaligeStand = spaetesterStand(
    einmaligePositionen.map((objekt) => objekt.stand),
    stichtag,
  );
  const einmaligeSteuernAbgaben = wertObjekt(
    einmaligeWert,
    'Summe der einmaligen Steuern und Abgaben (FR-008–FR-010)',
    einmaligeStand,
  );

  // Laufende Kosten je Jahr und Eigentümer (FR-011).
  const laufendeKosten = lkFn({
    eingabe: eingabeEffektiv,
    kantonModell,
    bundModell,
  });

  // Heimkosten und EL. Beim Erbfall vor Heimeintritt entfallen beide Zweige.
  let pflegeheim = null;
  let el;
  let elReiheEffektiv = [];
  if (erbfallVorEintritt) {
    el = {
      kanton: kantonModell.kanton,
      weg,
      reihe: [],
      kumuliert: wertObjekt(
        0,
        'Erbfall vor Heimeintritt: kein Heim-EL im Prognosefenster (FR-004)',
        stichtag,
      ),
      hinweise: [],
    };
  } else {
    pflegeheim = heimFn({ eingabe: eingabeEffektiv, bundModell });
    el = elFn({
      eingabe: eingabeEffektiv,
      kantonModell,
      bundModell,
    });
    elReiheEffektiv = Array.isArray(el.reihe) ? el.reihe : [];
    if (istErbfall) {
      // Design §5: das Todesjahr beendet die EL-Reihe des Erblassers.
      elReiheEffektiv = elReiheEffektiv.filter((zeile) => zeile.jahr < todJahr);
    }
  }

  // Beteiligung des Kindes (FR-014) mit dem wirksamen EL-Verlauf.
  const beteiligung = betFn({
    eingabe: eingabeEffektiv,
    bundModell,
    elVerlauf: { reihe: elReiheEffektiv },
  });

  // Heimkosten je Jahr: eigener Anteil des Bewohners (Eigenanteil +
  // Hotellerie-/Betreuungstaxe, FR-012; Tagestaxe × 365 Tage).
  let heimkostenJahr = null;
  if (pflegeheim) {
    const tag = numerisch(pflegeheim.eigenanteil) + numerisch(pflegeheim.hotellerieBetreuung);
    const stand = spaetesterStand(
      [pflegeheim.eigenanteil?.stand, pflegeheim.hotellerieBetreuung?.stand],
      stichtag,
    );
    heimkostenJahr = wertObjekt(
      tag * 365,
      'Heimkosten zulasten des Bewohners: Eigenanteil + Hotellerie-/Betreuungstaxe (FR-012)',
      stand,
    );
  }

  const lkReihe = Array.isArray(laufendeKosten.reihe)
    ? laufendeKosten.reihe
    : [];
  const reihe = [];
  let kumulierteKosten = einmaligeWert;
  for (let index = 0; index < prognosejahre; index += 1) {
    const jahr = heimJahr + index;
    const lkZeile = lkReihe.find((zeile) => zeile.jahr === jahr) ?? null;
    const elZeile = elReiheEffektiv.find((zeile) => zeile.jahr === jahr) ?? null;
    const istTodesJahr = istErbfall && jahr === todJahr;
    const istNachTod = istErbfall && jahr > todJahr;
    const heimAktiv =
      !erbfallVorEintritt && !istTodesJahr && !istNachTod && Boolean(heimkostenJahr);

    const kennzeichnung = [];
    if (lkZeile?.kennzeichnung) {
      kennzeichnung.push(lkZeile.kennzeichnung);
    }
    if (erbfallVorEintritt) {
      kennzeichnung.push({
        art: 'erbfall-vor-heimeintritt',
        text: `Erbfall im Jahr ${todJahr} liegt vor dem Heimeintritt ${heimJahr}.`,
        quelle: 'docs/design.md §5 (Ereignisfolge)',
        stand: stichtag,
      });
    }
    if (istTodesJahr) {
      kennzeichnung.push({
        art: 'erbfall-todesjahr',
        text:
          `Erbfall im Jahr ${todJahr}: Bewohner-Reihe beendet; Nachlass und ` +
          'EL-Rückerstattung werden in diesem Jahr fällig.',
        quelle: 'docs/design.md §5 (Ereignisfolge)',
        stand: stichtag,
      });
    }
    if (istNachTod) {
      kennzeichnung.push({
        art: 'erbfall-reihe-beendet',
        text: `Reihe nach dem Erbfall im Jahr ${todJahr} beendet.`,
        quelle: 'docs/design.md §5 (Ereignisfolge)',
        stand: stichtag,
      });
    }

    const heimkosten = heimAktiv ? heimkostenJahr : null;
    const elWert = heimAktiv && elZeile ? elZeile.elAnspruch : null;

    const zeile = {
      jahr,
      laufendeKosten: lkZeile?.gesamt ?? null,
      eigentuemer: lkZeile?.eigentuemer ?? null,
      eigenmietwertEffekt: lkZeile?.eigenmietwertEffekt ?? null,
      heimkosten,
      el: elWert,
      hausImVermoegen: elZeile?.hausImVermoegen ?? false,
      kennzeichnung,
      ende: istNachTod,
    };
    if (istTodesJahr) {
      zeile.ereignis = {
        art: 'erbfall',
        jahr,
        nachlass: beteiligung.nachlass,
        rueckerstattung: beteiligung.rueckerstattung,
      };
    }

    const tagesNetto =
      numerisch(lkZeile?.gesamt) +
      numerisch(heimkosten) -
      numerisch(elWert);
    kumulierteKosten += tagesNetto;
    zeile.jahreskostenNetto = wertObjekt(
      tagesNetto,
      'Laufende Kosten + Heimkosten − EL-Bezug (FR-011 bis FR-013)',
      spaetesterStand(
        [lkZeile?.gesamt?.stand, heimkosten?.stand, elWert?.stand],
        stichtag,
      ),
    );
    zeile.kumulierteKosten = wertObjekt(
      kumulierteKosten,
      'Kumulierte Nettokosten (einmalige Steuern/Abgaben + Jahresreihe)',
      spaetesterStand(
        [einmaligeSteuernAbgaben.stand, zeile.jahreskostenNetto.stand],
        stichtag,
      ),
    );
    reihe.push(zeile);
  }

  const laufendeKostenKumuliert =
    laufendeKosten.kumuliert?.gesamt ??
    wertObjekt(
      reihe.reduce((summe, zeile) => summe + numerisch(zeile.laufendeKosten), 0),
      'Summe der laufenden Kosten über den Prognosezeitraum (FR-011)',
      stichtag,
    );

  const elBezugKumuliert =
    beteiligung.elBezuege ??
    wertObjekt(
      reihe.reduce((summe, zeile) => summe + numerisch(zeile.el), 0),
      'Summe EL-Bezug über den Prognosezeitraum (FR-013)',
      stichtag,
    );

  const beteiligungKindWert =
    numerisch(beteiligung.rueckerstattung) +
    numerisch(beteiligung.sozialhilfeRueckgriff);
  const beteiligungKind = wertObjekt(
    beteiligungKindWert,
    'Beteiligung des Kindes: EL-Rückerstattung durch Erben + Sozialhilfe-Rückgriff (FR-014)',
    spaetesterStand(
      [
        beteiligung.rueckerstattung?.stand,
        beteiligung.sozialhilfeRueckgriff?.stand,
      ],
      stichtag,
    ),
  );

  // Endposition am Prognosezeitraum: Vermögen des Nachlasses (bei lebzeitiger
  // Übertragung zusätzlich der Netto-Gegenwert des Hauses, da dieses nicht im
  // Nachlass liegt) minus einmalige Abgaben, kumulierte Kosten der Reihe und
  // Rückerstattungen; EL-Bezüge entlasten die Position.
  const hausNetto = Math.max(
    0,
    (istZahl(eingabe.liegenschaft?.verkehrswertChf)
      ? eingabe.liegenschaft.verkehrswertChf
      : 0) -
      (istZahl(eingabe.liegenschaft?.hypothekChf)
        ? eingabe.liegenschaft.hypothekChf
        : 0),
  );
  const summeHeimkosten = reihe.reduce(
    (summe, zeile) => summe + numerisch(zeile.heimkosten),
    0,
  );
  const summeEl = reihe.reduce(
    (summe, zeile) => summe + numerisch(zeile.el),
    0,
  );
  const endpositionWert =
    numerisch(beteiligung.nachlass) +
    (weg === 'erbfall' ? 0 : hausNetto) -
    einmaligeWert -
    numerisch(laufendeKostenKumuliert) -
    summeHeimkosten +
    summeEl -
    numerisch(beteiligung.rueckerstattung) -
    numerisch(beteiligung.sozialhilfeRueckgriff);
  const endposition = wertObjekt(
    endpositionWert,
    'Endposition am Prognosezeitraum: Nachlass + Hausgegenwert (lebzeitig) − einmalige Steuern/Abgaben − laufende Kosten − Heimkosten + EL-Bezug − Beteiligung des Kindes (FR-015)',
    spaetesterStand(
      [
        beteiligung.nachlass?.stand,
        einmaligeSteuernAbgaben.stand,
        laufendeKostenKumuliert.stand,
        elBezugKumuliert.stand,
        beteiligungKind.stand,
      ],
      stichtag,
    ),
  );

  const hinweise = [];
  if (erbfallVorEintritt) {
    hinweise.push({
      regel: 'erbfall-vor-heimeintritt',
      text:
        `Erbfall im Jahr ${todJahr} liegt vor dem Heimeintritt ${heimJahr}: ` +
        'Heimkosten und Heim-EL entfallen in diesem Weg; ausgewiesen wird nur ' +
        'der Nachlass- und EL-Rückerstattungs-Mechanismus. Hinweis auf die ' +
        'Inkonsistenz mit dem Prognosefenster ab Heimeintritt.',
      quelle: 'docs/design.md §5 (Ereignisfolge)',
      stand: stichtag,
    });
  }
  if (Array.isArray(transfer.hinweise)) hinweise.push(...transfer.hinweise);
  if (Array.isArray(el.hinweise)) hinweise.push(...el.hinweise);
  if (Array.isArray(beteiligung.hinweise)) {
    hinweise.push(...beteiligung.hinweise);
  }

  return {
    weg,
    kanton: eingabe.kanton ?? kantonModell.kanton ?? null,
    prognosejahre,
    heimJahr,
    uebertragungJahr,
    reihe,
    hinweise,
    transfer,
    laufendeKosten,
    pflegeheim,
    el,
    beteiligung,
    summen: {
      einmaligeSteuernAbgaben,
      laufendeKostenKumuliert,
      elBezugKumuliert,
      beteiligungKind,
      endposition,
    },
  };
}

/**
 * Vergleicht alle drei Übertragungswege auf derselben Eingabe und Jahresbasis
 * (FR-015, NFR-001).
 *
 * @param {object} argumente
 * @param {object} argumente.eingabe Normalisierte Eingabe (§4.1)
 * @param {object} argumente.kantonModell Geladenes Kantonsmodell
 * @param {object} argumente.bundModell Geladenes Bundesmodell
 * @param {object} [argumente.engines] Optionale Engine-Stubs (Testdesign)
 * @returns {object} Ergebnis mit `wege` je Weg und tabellarischem `vergleich`
 */
export function berechneVergleich({
  eingabe,
  kantonModell,
  bundModell,
  engines,
} = {}) {
  const wege = {};
  for (const weg of WEGE) {
    wege[weg] = berechnePrognose({
      eingabe: { ...eingabe, weg },
      kantonModell,
      bundModell,
      engines,
    });
  }
  const erster = wege[WEGE[0]];
  return {
    kanton: eingabe?.kanton ?? kantonModell?.kanton ?? null,
    prognosejahre: erster.prognosejahre,
    heimJahr: erster.heimJahr,
    uebertragungJahr: erster.uebertragungJahr,
    wege,
    vergleich: WEGE.map((weg) => ({
      weg,
      label: WEG_LABEL[weg],
      ...wege[weg].summen,
    })),
  };
}
