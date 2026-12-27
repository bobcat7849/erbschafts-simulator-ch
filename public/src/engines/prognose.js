// public/src/engines/prognose.js — Ereignisfolge, Jahresreihe ab Heimeintritt,
// Szenarienvergleich über die drei Übertragungswege (FR-004, FR-015, FR-016,
// E4, design.md §5) sowie die Endposition am Prognosezeitraum.
//
// Reine Funktion, DOM-frei und in Node importierbar. Die Fach-Engines sind
// zustandslos je Jahr; diese Datei ist der einzige Eigentümer der Ereignisfolge:
// - Jahresraster ab `heimEintritt.jahr` über `annahmen.prognosejahre` (Default 10)
// - E11: das Erbjahr (`erbfall.jahr`) ist Heimeintrittsjahr + Prognosejahre − 1
//   in allen Wegen gleich; die Bewohner-Reihe (Heim, EL) endet im Todesjahr.
//   Im Todesjahr werden Nachlass und EL-Rückerstattung je Weg fällig.
// - E10: dynamischer Vermögensverzehr — heimkostenChfJahr geht an die EL-Engine,
//   der Vermögensstand am Reihenende an die Beteiligungs-Engine.
// - Eigenmietwert-Strukturbruch 1.1.2029 wird aus der Jahresreihe durchgereicht
//   und gekennzeichnet (Modellgrenze C-002).
//
// Jeder Ergebniswert trägt `{ wert, quelle, stand }`; ungerundet gerechnet,
// gerundet wird erst in der Anzeige (C-004). Die Engines sind über die
// optionale `engines`-Schnittstelle injizierbar (Stubs im Testdesign).

import { STANDARD_PROGNOSEJAHRE } from '../eingabe.js';
import {
  istText,
  istZahl,
  spaetesterStand,
  verlangeText,
  wertMitProvenance,
} from '../parameter.js';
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
  const todJahr = eingabe.erbfall?.jahr;
  if (!Number.isInteger(heimJahr)) {
    throw new Error('heimEintritt.jahr fehlt oder ist keine Jahreszahl');
  }
  if (!Number.isInteger(uebertragungJahr)) {
    throw new Error('uebertragung.jahr fehlt oder ist keine Jahreszahl');
  }
  if (!Number.isInteger(todJahr)) {
    throw new Error('erbfall.jahr fehlt oder ist keine Jahreszahl');
  }

  // E4/FR-016: Prognosejahre ab Heimeintritt, Default 10 Jahre.
  const prognosejahreRoh = eingabe.annahmen?.prognosejahre;
  const prognosejahre = Number.isInteger(prognosejahreRoh)
    ? prognosejahreRoh
    : STANDARD_PROGNOSEJAHRE;
  if (prognosejahre < 1) {
    throw new Error('annahmen.prognosejahre muss mindestens 1 betragen');
  }
  // E11-Invariante: das Erbjahr ist das Ende des Prognosezeitraums.
  if (todJahr !== heimJahr + prognosejahre - 1) {
    throw new Error(
      'erbfall.jahr muss heimEintritt.jahr + annahmen.prognosejahre - 1 entsprechen (E11)',
    );
  }
  const eingabeEffektiv = {
    ...eingabe,
    annahmen: { ...(eingabe.annahmen ?? {}), prognosejahre },
  };

  const stichtag = verlangeText(
    istText(bundModell.stichtag) ? bundModell.stichtag : kantonModell.stichtag,
    'stichtag (Bundes-/Kantonsmodell)',
  );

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
  const einmaligeSteuernAbgaben = wertMitProvenance(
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

  // Heimkosten je Jahr: eigener Anteil des Bewohners (Eigenanteil +
  // Hotellerie-/Betreuungstaxe, FR-012; Tagestaxe × 365 Tage) — die
  // Pflegeheim-Engine liefert das Total als `totalJahr`. E10: vor der
  // EL-Engine berechnet, weil sie den Selbstzahlungs-Fehlbetrag braucht.
  const pflegeheim = heimFn({ eingabe: eingabeEffektiv, bundModell });
  let heimkostenJahr = null;
  if (pflegeheim) {
    heimkostenJahr = pflegeheim.totalJahr ?? (() => {
      const tag = numerisch(pflegeheim.eigenanteil) + numerisch(pflegeheim.hotellerieBetreuung);
      const stand = spaetesterStand(
        [pflegeheim.eigenanteil?.stand, pflegeheim.hotellerieBetreuung?.stand],
        stichtag,
      );
      return wertMitProvenance(
        tag * 365,
        'Heimkosten zulasten des Bewohners: Eigenanteil + Hotellerie-/Betreuungstaxe (FR-012)',
        stand,
      );
    })();
  }

  // EL-Reihe endet vor dem Todesjahr (E11, in allen Wegen gleich). E10:
  // dynamischer Vermögensverzehr mit heimkostenChfJahr. Die tatsächlich
  // verrechnete Heim-Tagestaxe (Eigenanteil + Hotellerie-/Betreuungstaxe,
  // FR-012) wird durchgereicht: die EL erkennen sie an, höchstens den
  // kantonalen Höchstansatz (Art. 10 Abs. 2 ELG; el.js rechnet min). Ohne
  // Aufschlüsselung im Pflegeheim-Ergebnis (nur mit injizierbarem Custom-
  // heimFn möglich) fällt el.js auf den Höchstansatz zurück.
  const heimTagestaxeChfTag =
    pflegeheim &&
    istZahl(pflegeheim.eigenanteil?.wert) &&
    istZahl(pflegeheim.hotellerieBetreuung?.wert)
      ? pflegeheim.eigenanteil.wert + pflegeheim.hotellerieBetreuung.wert
      : undefined;
  const el = elFn({
    eingabe: eingabeEffektiv,
    kantonModell,
    bundModell,
    heimkostenChfJahr: heimkostenJahr?.wert,
    heimTagestaxeChfTag,
  });
  const elReiheEffektiv = Array.isArray(el.reihe) ? el.reihe : [];

  // E10: Beteiligung rechnet mit dem Vermögensstand am Ende der EL-Reihe.
  const standAmEnde =
    elReiheEffektiv.at(-1)?.vermoegensstandEnde?.wert ??
    eingabeEffektiv.finanz?.uebrigesReinvermoegenChf ??
    0;
  // D5: nach Verwertung zählt nur der verbleibende Liegenschaftswert im Nachlass.
  const liegenschaftswertAmEnde =
    elReiheEffektiv.at(-1)?.liegenschaftswertEnde?.wert;

  // Beteiligung des Kindes (FR-014) mit dem wirksamen EL-Verlauf.
  const beteiligung = betFn({
    eingabe: eingabeEffektiv,
    bundModell,
    elVerlauf: { reihe: elReiheEffektiv },
    vermoegensstandChf: standAmEnde,
    liegenschaftswertChf: liegenschaftswertAmEnde,
  });
  // Verwandtenunterstützung und Sozialhilfe je Heimjahr an die EL-Reihe
  // hängen (Spalten in der Tabelle «Ergänzungsleistungen und
  // Verwandtenunterstützung je Jahr»).
  const verwandtenReihe = Array.isArray(beteiligung?.verwandtenunterstuetzungReihe)
    ? beteiligung.verwandtenunterstuetzungReihe
    : [];
  const sozialhilfeReihe = Array.isArray(beteiligung?.sozialhilfeReihe)
    ? beteiligung.sozialhilfeReihe
    : [];
  const elErgebnis = {
    ...el,
    reihe: elReiheEffektiv.map((zeile) => {
      const verwandtenEintrag = verwandtenReihe.find(
        (e) => e.jahr === zeile.jahr,
      );
      const sozialhilfeEintrag = sozialhilfeReihe.find(
        (e) => e.jahr === zeile.jahr,
      );
      if (!verwandtenEintrag && !sozialhilfeEintrag) return zeile;
      return {
        ...zeile,
        ...(verwandtenEintrag ? { verwandtenunterstuetzung: verwandtenEintrag } : {}),
        ...(sozialhilfeEintrag ? { sozialhilfe: sozialhilfeEintrag } : {}),
      };
    }),
  };

  const lkReihe = Array.isArray(laufendeKosten.reihe)
    ? laufendeKosten.reihe
    : [];
  const reihe = [];
  for (let index = 0; index < prognosejahre; index += 1) {
    const jahr = heimJahr + index;
    const lkZeile = lkReihe.find((zeile) => zeile.jahr === jahr) ?? null;
    const elZeile = elReiheEffektiv.find((zeile) => zeile.jahr === jahr) ?? null;
    const istTodesJahr = jahr === todJahr;
    const heimAktiv = !istTodesJahr;

    const kennzeichnung = [];
    if (lkZeile?.kennzeichnung) {
      kennzeichnung.push(lkZeile.kennzeichnung);
    }
    if (istTodesJahr) {
      kennzeichnung.push({
        art: 'todesjahr',
        text:
          `Todesjahr ${todJahr}: Bewohner-Reihe beendet; Nachlass und ` +
          'EL-Rückerstattung werden in diesem Jahr fällig.',
        quelle: 'docs/design.md §5 (Ereignisfolge, E11)',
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
    };
    if (istTodesJahr) {
      zeile.ereignis = {
        art: 'erbfall',
        jahr,
        nachlass: beteiligung.nachlass,
        rueckerstattung: beteiligung.rueckerstattung,
      };
    }
    reihe.push(zeile);
  }

  const laufendeKostenKumuliert =
    laufendeKosten.kumuliert?.gesamt ??
    wertMitProvenance(
      reihe.reduce((summe, zeile) => summe + numerisch(zeile.laufendeKosten), 0),
      'Summe der laufenden Kosten über den Prognosezeitraum (FR-011)',
      stichtag,
    );

  // Kennzahl der Vergleichstabelle. Kopplung zur Endposition: die EL-Engine
  // (el.js) und der wirksame EL-Verlauf nutzen dieselben Fenstergrenzen
  // (Heimeintritt bis vor das Todesjahr). T8.7 fängt ein Auseinanderlaufen.
  const elBezugKumuliert =
    beteiligung.elBezuege ??
    wertMitProvenance(
      reihe.reduce((summe, zeile) => summe + numerisch(zeile.el), 0),
      'Summe EL-Bezug über den Prognosezeitraum (FR-013)',
      stichtag,
    );

  const beteiligungKindWert =
    numerisch(beteiligung.rueckerstattung) +
    numerisch(beteiligung.sozialhilfeRueckgriff) +
    numerisch(beteiligung.verwandtenunterstuetzung);
  const beteiligungKind = wertMitProvenance(
    beteiligungKindWert,
    'Beteiligung des Kindes: EL-Rückerstattung durch Erben + Sozialhilfe-Rückgriff + Verwandtenunterstützung (FR-014)',
    spaetesterStand(
      [
        beteiligung.rueckerstattung?.stand,
        beteiligung.sozialhilfeRueckgriff?.stand,
        beteiligung.verwandtenunterstuetzung?.stand,
      ],
      stichtag,
    ),
  );

  // Endposition am Prognosezeitraum (E10, Annahme Floor 0/Sozialhilfe):
  // Vermögen des Nachlasses (bei
  // lebzeitiger Übertragung zusätzlich der Netto-Gegenwert des Hauses, da
  // dieses nicht im Nachlass liegt) minus einmalige Abgaben, kumulierte
  // laufende Kosten und Beteiligung des Kindes. Die jährliche
  // Vermögensänderung (Verzehr/Selbstzahlung) steckt bereits im Nachlass;
  // Renten-/EL-Überschuss wird als konsumiert angenommen.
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
  const endpositionWert =
    numerisch(beteiligung.nachlass) +
    (weg === 'erbfall' ? 0 : hausNetto) -
    einmaligeWert -
    numerisch(laufendeKostenKumuliert) -
    beteiligungKindWert;
  const endposition = wertMitProvenance(
    endpositionWert,
    'Endposition am Prognosezeitraum: Nachlass + Hausgegenwert (lebzeitig) − einmalige Steuern/Abgaben − laufende Kosten − Beteiligung des Kindes (EL-Rückerstattung + Sozialhilfe-Rückgriff + Verwandtenunterstützung; FR-015; E10: jährliche Vermögensänderung steckt im Nachlass — Vermögensstand Floor 0, der ungedeckte Bedarf läuft über Verwandtenunterstützung und Sozialhilfe; Renten-/EL-Überschuss als konsumiert angenommen)',
    spaetesterStand(
      [
        beteiligung.nachlass?.stand,
        einmaligeSteuernAbgaben.stand,
        laufendeKostenKumuliert.stand,
        beteiligungKind.stand,
      ],
      stichtag,
    ),
  );

  const heimkostenKumuliert = wertMitProvenance(
    summeHeimkosten,
    'Summe der Heimkosten über den Prognosezeitraum (FR-012)',
    stichtag,
  );
  const hausgegenwert = wertMitProvenance(
    weg === 'erbfall' ? 0 : hausNetto,
    'Netto-Gegenwert des Hauses (Verkehrswert − Hypothek) bei lebzeitiger ' +
      'Übertragung: das Haus liegt nicht im Nachlass und zählt deshalb ' +
      'direkt zur Endposition (FR-015)',
    stichtag,
  );

  // Die Fach-Hinweise der Transfer-, EL- und Beteiligung-Engines stehen
  // bereits in ihren je-Weg-Abschnitten; hier würden sie nur dupliziert.
  const hinweise = [];

  return {
    weg,
    kanton: eingabe.kanton ?? kantonModell.kanton ?? null,
    prognosejahre,
    heimJahr,
    todJahr,
    uebertragungJahr,
    reihe,
    hinweise,
    transfer,
    laufendeKosten,
    pflegeheim,
    el: elErgebnis,
    beteiligung,
    summen: {
      nachlass: beteiligung.nachlass,
      hausgegenwert,
      einmaligeSteuernAbgaben,
      laufendeKostenKumuliert,
      heimkostenKumuliert,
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
