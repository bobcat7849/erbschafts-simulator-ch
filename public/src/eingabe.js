// public/src/eingabe.js — Eingabe-Datenmodell, Validierung und Plausibilitätshinweise
// (§4.1, FR-001–007, FR-016, E5, C-004/005). DOM-frei und in Node importierbar.
//
// C-004 Rundungsmodus (festgelegt in #2.2): Die Anzeige rundet auf ganze Franken
// **kaufmännisch** (halbe Franken werden von null weg aufgerundet, 0.5 → 1).
// Engines rechnen ungerundet in CHF; diese Datei rundet nur über `rundeChf`
// für Anzeigezwecke, nie für Rechenwerte.
//
// E5 AHV-Plausibilitätsgrenze (festgelegt in #2.2): Annahme `annahme: true`.
// Die AHV/IV-Höchstrente einer Einzelperson beträgt 2026 rund CHF 2 520/Monat
// (BSV; mit 13. Monatsrente ca. CHF 32 760/Jahr). Als grosszügige
// Plausibilitätsgrenze für AHV/IV-Renten (inkl. Sonderfälle) gilt
// CHF 60 000/Jahr. Überschreitungen sind nur ein Hinweis, kein Block (E5).

import { WEGE } from './engines/prognose.js';

export { WEGE };

export const STANDARD_PROGNOSEJAHRE = 10;

export const AHV_IV_PLAUSIBILITAETSGRENZE_CHF_JAHR = 60000;

export const AHV_IV_PLAUSIBILITAETSQUELLE = {
  annahme: true,
  grenzeChfJahr: AHV_IV_PLAUSIBILITAETSGRENZE_CHF_JAHR,
  begruendung:
    'Modellannahme E5: grosszügige Obergrenze über der AHV/IV-Höchstrente ' +
    'einer Einzelperson 2026 (BSV; ca. CHF 2 520/Monat, mit 13. Rente ca. CHF 32 760/Jahr).',
};

// Formular-Defaults, die nicht ausdrücklich in der Spezifikation stehen,
// sind als Modellannahmen dokumentiert (C-001).
const STANDARD_PFLEGESTUFE = 6;
const STANDARD_HOTELLERIE_BETREUUNG_CHF_TAG = 100;
const STANDARD_KIND_ALTER = 50;

export const KANTONE = ['BE', 'ZH'];
export const WOHNRECHT_VARIANTEN = ['keins', 'wohnrecht'];
export const BEMESSUNGSSATZ_MODI = ['kanton', 'eigener-satz'];
export const KIND_HAUSHALTE = ['alleinstehend', 'verheiratet'];

// Kaufmännische Rundung auf ganze Franken, nur für die Anzeige (C-004).
export function rundeChf(betrag) {
  const zahl = Number(betrag);
  if (!Number.isFinite(zahl)) return NaN;
  const vorzeichen = zahl < 0 ? -1 : 1;
  return vorzeichen * Math.round(Math.abs(zahl));
}

function zuZahl(wert, fallback = 0) {
  if (wert === undefined || wert === null || wert === '') return fallback;
  if (typeof wert === 'number') return wert;
  const zahl = Number(String(wert).trim().replace(/['\s]/g, ''));
  return Number.isNaN(zahl) ? Number.NaN : zahl;
}

function jahrOderNull(wert) {
  if (wert === undefined || wert === null || wert === '') return null;
  const zahl = Number(wert);
  return Number.isFinite(zahl) ? zahl : Number.NaN;
}

// Baut das §4.1-Eingabeobjekt mit Defaults und festen V1-Werten.
export function normalisiereEingabe(roh = {}) {
  const quelle = roh && typeof roh === 'object' ? roh : {};
  const liegenschaft = quelle.liegenschaft ?? {};
  const uebertragung = quelle.uebertragung ?? {};
  const heimEintritt = quelle.heimEintritt ?? {};
  const finanz = quelle.finanz ?? {};
  const kind = quelle.kind ?? {};
  const nutzung = quelle.nutzung ?? {};
  const annahmen = quelle.annahmen ?? {};

  // Der Übertragungsweg wird im Vergleich je Szenario gesetzt (FR-003/FR-015);
  // das Formular erhebt Gegenleistung und Wohnrecht immer, alle drei Wege
  // nutzen dieselben Eingaben.
  const weg = quelle.weg ?? 'erbfall';
  const wohnrecht = nutzung.wohnrecht ?? 'keins';
  const gegenleistungRoh =
    quelle.uebertragung?.gegenleistungChf ??
    quelle.gegenleistungChf;

  const bemessungssatzModus = annahmen.bemessungssatzModus ?? 'kanton';
  const eigenerSatz =
    bemessungssatzModus === 'eigener-satz'
      ? {
          bemessungssatzProzent: zuZahl(
            annahmen.bemessungssatzProzent,
            Number.NaN,
          ),
        }
      : {};

  const heimJahr = jahrOderNull(heimEintritt.jahr);
  const prognosejahre = zuZahl(
    annahmen.prognosejahre,
    STANDARD_PROGNOSEJAHRE,
  );
  // E11: das Erbjahr (Todesjahr) ist das Ende des Prognosezeitraums und
  // wird an genau einer Stelle abgeleitet — ein mitgegebenes erbfall.jahr
  // wird überschrieben.
  const erbfallJahr =
    heimJahr !== null && Number.isFinite(heimJahr) && Number.isFinite(prognosejahre)
      ? heimJahr + prognosejahre - 1
      : null;

  return {
    kanton: quelle.kanton ?? 'BE',
    liegenschaft: {
      verkehrswertChf: zuZahl(liegenschaft.verkehrswertChf, 0),
      steuerwertChf: zuZahl(liegenschaft.steuerwertChf, 0),
      hypothekChf: zuZahl(liegenschaft.hypothekChf, 0),
    },
    weg,
    uebertragung: {
      jahr: jahrOderNull(uebertragung.jahr),
      gegenleistungChf: zuZahl(gegenleistungRoh, 0),
    },
    heimEintritt: {
      jahr: heimJahr,
    },
    erbfall: {
      jahr: erbfallJahr,
    },
    konstellation: {
      beziehung: 'direktes-kind',
      zivilstand: 'verwitwet',
    },
    finanz: {
      ahvIvRenteChfJahr: zuZahl(finanz.ahvIvRenteChfJahr, 0),
      pkRenteChfJahr: zuZahl(finanz.pkRenteChfJahr, 0),
      uebrigesReinvermoegenChf: zuZahl(finanz.uebrigesReinvermoegenChf, 0),
    },
    kind: {
      einkommenChfJahr: zuZahl(kind.einkommenChfJahr, 0),
      vermoegenChf: zuZahl(kind.vermoegenChf, 0),
      alter: zuZahl(kind.alter, STANDARD_KIND_ALTER),
      haushalt: kind.haushalt ?? 'alleinstehend',
      kinderImHaushalt: zuZahl(kind.kinderImHaushalt, 0),
    },
    nutzung: {
      form: 'selbstbewohnt',
      wohnrecht,
    },
    annahmen: {
      pflegestufe: zuZahl(annahmen.pflegestufe, STANDARD_PFLEGESTUFE),
      hotellerieBetreuungChfTag: zuZahl(
        annahmen.hotellerieBetreuungChfTag,
        STANDARD_HOTELLERIE_BETREUUNG_CHF_TAG,
      ),
      prognosejahre,
      bemessungssatzModus,
      ...eigenerSatz,
    },
  };
}

// Validiert das normalisierte Eingabeobjekt.
// Rückgabe: { gueltig, eingabe, meldungen, hinweise }.
// meldungen = blockende Fehler (deutsch), hinweise = E5-Hinweise ohne Block.
export function validiereEingabe(roh = {}) {
  const eingabe = normalisiereEingabe(roh);
  const meldungen = [];
  const hinweise = [];

  const melde = (feld, text) => meldungen.push({ feld, text });
  const hinweis = (feld, text) => hinweise.push({ feld, text });

  if (!KANTONE.includes(eingabe.kanton)) {
    melde('kanton', 'Kanton muss BE oder ZH sein.');
  }
  if (!WEGE.includes(eingabe.weg)) {
    melde('weg', 'Weg muss Erbfall, Schenkung oder gemischte Schenkung sein.');
  }

  const l = eingabe.liegenschaft;
  if (!Number.isFinite(l.verkehrswertChf) || l.verkehrswertChf <= 0) {
    melde('liegenschaft.verkehrswertChf', 'Verkehrswert muss grösser als 0 CHF sein.');
  }
  if (!Number.isFinite(l.steuerwertChf) || l.steuerwertChf <= 0) {
    melde('liegenschaft.steuerwertChf', 'Steuerwert muss grösser als 0 CHF sein.');
  }
  if (!Number.isFinite(l.hypothekChf) || l.hypothekChf < 0) {
    melde('liegenschaft.hypothekChf', 'Hypothek darf nicht negativ sein.');
  }

  const u = eingabe.uebertragung;
  if (u.jahr === null || Number.isNaN(u.jahr)) {
    melde('uebertragung.jahr', 'Übertragungsjahr fehlt.');
  } else if (!Number.isInteger(u.jahr) || u.jahr < 1900 || u.jahr > 2200) {
    melde('uebertragung.jahr', 'Übertragungsjahr muss eine ganze Jahreszahl sein.');
  }
  if (!Number.isFinite(u.gegenleistungChf) || u.gegenleistungChf < 0) {
    melde('uebertragung.gegenleistungChf', 'Gegenleistung darf nicht negativ sein.');
  }

  const h = eingabe.heimEintritt;
  if (h.jahr === null || Number.isNaN(h.jahr)) {
    melde('heimEintritt.jahr', 'Pflegeheimeintrittsjahr fehlt.');
  } else if (!Number.isInteger(h.jahr) || h.jahr < 1900 || h.jahr > 2200) {
    melde('heimEintritt.jahr', 'Pflegeheimeintrittsjahr muss eine ganze Jahreszahl sein.');
  }

  const f = eingabe.finanz;
  if (!Number.isFinite(f.ahvIvRenteChfJahr) || f.ahvIvRenteChfJahr < 0) {
    melde('finanz.ahvIvRenteChfJahr', 'AHV/IV-Rente darf nicht negativ sein.');
  }
  if (!Number.isFinite(f.pkRenteChfJahr) || f.pkRenteChfJahr < 0) {
    melde('finanz.pkRenteChfJahr', 'Pensionskassenrente darf nicht negativ sein.');
  }
  if (
    !Number.isFinite(f.uebrigesReinvermoegenChf) ||
    f.uebrigesReinvermoegenChf < 0
  ) {
    melde('finanz.uebrigesReinvermoegenChf', 'Übriges Reinvermögen darf nicht negativ sein.');
  }

  const k = eingabe.kind;
  if (!Number.isFinite(k.einkommenChfJahr) || k.einkommenChfJahr < 0) {
    melde(
      'kind.einkommenChfJahr',
      'Steuerbares Einkommen des Kindes darf nicht negativ sein.',
    );
  }
  if (!Number.isFinite(k.vermoegenChf) || k.vermoegenChf < 0) {
    melde(
      'kind.vermoegenChf',
      'Steuerbares Vermögen des Kindes darf nicht negativ sein.',
    );
  }
  if (!Number.isInteger(k.alter) || k.alter < 18 || k.alter > 120) {
    melde(
      'kind.alter',
      'Alter des Kindes muss eine ganze Zahl von 18 bis 120 Jahren sein.',
    );
  }
  if (!KIND_HAUSHALTE.includes(k.haushalt)) {
    melde(
      'kind.haushalt',
      'Haushalt des Kindes muss «alleinstehend» oder «verheiratet» sein.',
    );
  }
  if (!Number.isInteger(k.kinderImHaushalt) || k.kinderImHaushalt < 0) {
    melde(
      'kind.kinderImHaushalt',
      'Kinder im Haushalt des Kindes müssen eine ganze Zahl ab 0 sein.',
    );
  }

  if (!WOHNRECHT_VARIANTEN.includes(eingabe.nutzung.wohnrecht)) {
    melde(
      'nutzung.wohnrecht',
      'Wohnrecht muss «keins» oder «wohnrecht» sein.',
    );
  }

  const a = eingabe.annahmen;
  if (
    !Number.isInteger(a.pflegestufe) ||
    a.pflegestufe < 1 ||
    a.pflegestufe > 12
  ) {
    melde('annahmen.pflegestufe', 'Pflegestufe muss eine ganze Zahl von 1 bis 12 sein.');
  }
  if (
    !Number.isFinite(a.hotellerieBetreuungChfTag) ||
    a.hotellerieBetreuungChfTag <= 0
  ) {
    melde(
      'annahmen.hotellerieBetreuungChfTag',
      'Hotellerie-/Betreuungstaxe muss grösser als 0 CHF pro Tag sein.',
    );
  }
  if (!Number.isInteger(a.prognosejahre) || a.prognosejahre < 1) {
    melde('annahmen.prognosejahre', 'Prognosejahre müssen mindestens 1 betragen.');
  }
  if (!BEMESSUNGSSATZ_MODI.includes(a.bemessungssatzModus)) {
    melde(
      'annahmen.bemessungssatzModus',
      'Bemessungssatz-Modus muss «kanton» oder «eigener-satz» sein.',
    );
  } else if (a.bemessungssatzModus === 'eigener-satz') {
    if (
      !Number.isFinite(a.bemessungssatzProzent) ||
      a.bemessungssatzProzent < 0 ||
      a.bemessungssatzProzent > 100
    ) {
      melde(
        'annahmen.bemessungssatzProzent',
        'Eigener Bemessungssatz muss zwischen 0 und 100 % liegen.',
      );
    }
  }

  // E5: Plausibilitätshinweise — ohne Block.
  if (
    Number.isFinite(l.steuerwertChf) &&
    Number.isFinite(l.verkehrswertChf) &&
    l.steuerwertChf > l.verkehrswertChf
  ) {
    hinweis(
      'liegenschaft.steuerwertChf',
      'Der Steuerwert liegt über dem Verkehrswert — bitte Angaben prüfen.',
    );
  }
  if (
    Number.isFinite(f.ahvIvRenteChfJahr) &&
    f.ahvIvRenteChfJahr > AHV_IV_PLAUSIBILITAETSGRENZE_CHF_JAHR
  ) {
    hinweis(
      'finanz.ahvIvRenteChfJahr',
      'Die AHV/IV-Rente liegt über der Plausibilitätsgrenze von 60 000 CHF pro Jahr — bitte prüfen.',
    );
  }
  // Massgebender Wert ist der Verkehrswert: Ab Gegenleistung ≥ Verkehrswert
  // liegt keine gemischte Schenkung mehr vor (entgeltlicher Erwerb).
  if (
    Number.isFinite(u.gegenleistungChf) &&
    Number.isFinite(l.verkehrswertChf) &&
    l.verkehrswertChf > 0 &&
    u.gegenleistungChf >= l.verkehrswertChf
  ) {
    hinweis(
      'uebertragung.gegenleistungChf',
      'Die Gegenleistung erreicht oder übersteigt den Verkehrswert — für die gemischte Schenkung liegt keine Schenkung mehr vor (entgeltlicher Erwerb).',
    );
  }

  return {
    gueltig: meldungen.length === 0,
    eingabe,
    meldungen,
    hinweise,
  };
}
