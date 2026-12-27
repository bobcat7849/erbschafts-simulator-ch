// public/src/main.js — Orchestrierung der Eingabe (Ticket #2.2).
// Zustandsloser Import in Node muss ohne DOM möglich bleiben.

import { normalisiereEingabe, validiereEingabe } from './eingabe.js';
import { ladeKantonsmodelle } from './kantone.js';
import { rendereAbschnittLaufendeKosten } from './ui/abschnitt-laufende-kosten.js';
import { rendereAbschnittTransfer } from './ui/abschnitt-transfer.js';
import { rendereAbschnittPflegeheim } from './ui/abschnitt-pflegeheim.js';
import { rendereAbschnittEl } from './ui/abschnitt-el.js';
import {
  rendereAbschnittBeteiligung,
  rendereAbschnittNachlass,
} from './ui/abschnitt-beteiligung.js';
import { berechnePflegeheim } from './engines/pflegeheim.js';
import { berechneVergleich, WEG_LABEL, WEGE } from './engines/prognose.js';
import {
  berechnungenFuerKennzahl,
  rendereErgebnisse,
} from './ui/ergebnisse.js';

function formWert(form, name) {
  const element = form?.elements?.namedItem?.(name) ?? form?.elements?.[name];
  if (!element) return undefined;
  return element.value;
}

export function sammleRohEingabe(form) {
  return {
    kanton: formWert(form, 'kanton'),
    liegenschaft: {
      verkehrswertChf: formWert(form, 'verkehrswertChf'),
      steuerwertChf: formWert(form, 'steuerwertChf'),
      hypothekChf: formWert(form, 'hypothekChf'),
    },
    uebertragung: {
      jahr: formWert(form, 'uebertragungJahr'),
      gegenleistungChf: formWert(form, 'gegenleistungChf'),
    },
    heimEintritt: {
      jahr: formWert(form, 'heimEintrittJahr'),
    },
    finanz: {
      ahvIvRenteChfJahr: formWert(form, 'ahvIvRenteChfJahr'),
      pkRenteChfJahr: formWert(form, 'pkRenteChfJahr'),
      uebrigesReinvermoegenChf: formWert(form, 'uebrigesReinvermoegenChf'),
    },
    kind: {
      einkommenChfJahr: formWert(form, 'kindEinkommenChfJahr'),
      vermoegenChf: formWert(form, 'kindVermoegenChf'),
      alter: formWert(form, 'kindAlter'),
      haushalt: formWert(form, 'kindHaushalt'),
      kinderImHaushalt: formWert(form, 'kindKinderImHaushalt'),
    },
    nutzung: {
      wohnrecht:
        formWert(form, 'wohnrecht') === 'Mit vorbehaltenem Wohnrecht'
          ? 'wohnrecht'
          : 'keins',
    },
    annahmen: {
      pflegestufe: formWert(form, 'pflegestufe'),
      hotellerieBetreuungChfTag: formWert(form, 'hotellerieBetreuungChfTag'),
      prognosejahre: formWert(form, 'prognosejahre'),
      bemessungssatzModus: formWert(form, 'bemessungssatzModus'),
      bemessungssatzProzent: formWert(form, 'bemessungssatzProzent'),
    },
  };
}

function aktualisiereBemessungssatzFeld(dokument, modus) {
  const feld = dokument.getElementById('feld-bemessungssatz-eigener');
  if (feld) feld.hidden = modus !== 'eigener-satz';
}

// E11: das Erbjahr wird aus Heimeintrittsjahr + Prognosejahre abgeleitet und
// im schreibgeschützten Feld angezeigt.
function aktualisiereErbjahrFeld(dokument, form) {
  const feld = dokument.getElementById('erbfallJahr');
  if (!feld) return;
  const eingabe = normalisiereEingabe(sammleRohEingabe(form));
  feld.value = Number.isInteger(eingabe.erbfall.jahr)
    ? String(eingabe.erbfall.jahr)
    : '';
}

function ohneWegJson(o) {
  const { weg, ...rest } = o ?? {};
  return JSON.stringify(rest);
}

/**
 * Vergleicht zwei Weg-Ergebnisse auf Anzeige-Gleichheit der EL-Reihe
 * (das `weg`-Feld bleibt aussen vor); genutzt, um die EL-Tabelle
 * gruppiert zu rendern, wenn sich Wege identisch zeigen.
 */
export function elAnzeigeIdentisch(a, b) {
  return ohneWegJson(a?.el) === ohneWegJson(b?.el);
}

/**
 * Vergleicht zwei Weg-Ergebnisse auf Anzeige-Gleichheit der Beteiligung.
 */
export function beteiligungAnzeigeIdentisch(a, b) {
  return ohneWegJson(a?.beteiligung) === ohneWegJson(b?.beteiligung);
}

/**
 * Vergleicht zwei Weg-Ergebnisse auf Anzeige-Gleichheit von EL und
 * Beteiligung; genutzt, um die Beteiligungstabelle für Schenkung und
 * gemischte Schenkung einmal statt zweimal zu rendern, wenn sie
 * identisch aussehen.
 */
export function elBeteiligungIdentisch(a, b) {
  return elAnzeigeIdentisch(a, b) && beteiligungAnzeigeIdentisch(a, b);
}

function zeigeListe(dokument, behaelter, titel, eintraege, klasse) {
  if (!behaelter) return;
  behaelter.replaceChildren();
  if (eintraege.length === 0) return;
  const ueberschrift = dokument.createElement('p');
  ueberschrift.textContent = titel;
  ueberschrift.className = klasse;
  const liste = dokument.createElement('ul');
  for (const text of eintraege) {
    const punkt = dokument.createElement('li');
    punkt.textContent = text;
    liste.append(punkt);
  }
  behaelter.append(ueberschrift, liste);
}

async function zeigeErgebnisse(dokument, eingabe) {
  const behaelter = dokument.getElementById('ergebnis');
  if (!behaelter) return;
  try {
    const { kantonModelle, bund } = await ladeKantonsmodelle();
    const kantonModell = kantonModelle[eingabe.kanton];
    if (!kantonModell) return;
    const optionen = { stichtag: kantonModell.stichtag };
    const vergleich = berechneVergleich({
      eingabe,
      kantonModell,
      bundModell: bund,
    });
    rendereErgebnisse(dokument, behaelter, vergleich, optionen);

    // Die Abschnitte folgen der Reihenfolge der Übersichtstabelle und
    // tragen deren Kennzahl-Nummern im Titel; die Berechnung der Kennzahl
    // steht im jeweiligen Abschnitt (Nutzerentscheidung).
    const berechnungenFuer = (schluessel) => {
      const texte = berechnungenFuerKennzahl(vergleich, schluessel);
      return texte.length > 0 ? [texte.join(' · ')] : [];
    };

    // Beteiligungs-Gruppierung (für die Abschnitte 1 und 7): identische
    // Wege teilen eine Spalte.
    const beteiligungWegGruppen = [];
    for (const weg of WEGE) {
      const letzte = beteiligungWegGruppen.at(-1);
      if (
        letzte &&
        beteiligungAnzeigeIdentisch(
          vergleich.wege[letzte.at(-1)],
          vergleich.wege[weg],
        )
      ) {
        letzte.push(weg);
      } else {
        beteiligungWegGruppen.push([weg]);
      }
    }

    // Abschnitt 1 (Nachlass) zuerst, dann die folgenden in der Reihenfolge
    // der Übersichtstabelle.
    rendereAbschnittNachlass(
      dokument,
      behaelter,
      beteiligungWegGruppen.map((gruppe) => ({
        wege: gruppe,
        beteiligung: vergleich.wege[gruppe[0]].beteiligung,
      })),
      optionen,
    );

    // Einmalige Steuern und Abgaben in einer gemeinsamen Tabelle über alle
    // Wege (FR-008–FR-010): Zeile je Position, Spalte je Weg. Kennzahlen 2–3
    // (Hausgegenwert, Einmalige Steuern/Abgaben).
    rendereAbschnittTransfer(
      dokument,
      behaelter,
      WEGE.map((weg) => vergleich.wege[weg].transfer),
      optionen,
    );

    // Weg-unabhängige Abschnitte einmal statt dreifach: die Pflegeheim-
    // Engine kennt den Übertragungsweg nicht, die laufenden Kosten
    // unterscheiden sich je Weg nur in der Eigentümer-Zuordnung
    // (FR-011, FR-012). Kennzahlen 4–5.
    rendereAbschnittLaufendeKosten(
      dokument,
      behaelter,
      WEGE.map((weg) => ({
        weg,
        ergebnis: vergleich.wege[weg].laufendeKosten,
      })),
      optionen,
    );
    // Die Pflegeheim-Engine kennt den Weg nicht — bei Erbfall vor Heimeintritt
    // hat nur dieser Weg kein Ergebnis; dann nehmen wir das eines anderen Wegs
    // (die Werte sind wegen der weg-unabhängigen Engine identisch).
    const pflegeheimIrgendeinWeg = WEGE.map(
      (weg) => vergleich.wege[weg]?.pflegeheim,
    ).find(Boolean);
    if (pflegeheimIrgendeinWeg) {
      // Maximalstufe 12 als zweite Spalte (Nutzerwunsch); scheitert sie
      // (ungültige Eingabe), rendert der Abschnitt ohne sie.
      let pflegeheimMaxStufe = null;
      try {
        pflegeheimMaxStufe = berechnePflegeheim({
          eingabe: {
            ...eingabe,
            annahmen: { ...eingabe.annahmen, pflegestufe: 12 },
          },
          bundModell: bund,
        });
      } catch {
        pflegeheimMaxStufe = null;
      }
      rendereAbschnittPflegeheim(
        dokument,
        behaelter,
        pflegeheimIrgendeinWeg,
        { ...optionen, pflegeheimMaxStufe },
      );
    } else {
      dokument.getElementById?.('ergebnis-pflegeheim')?.remove?.();
    }

    // EL und Beteiligung des Kindes, beide als EINE Tabelle: Zeilen bzw.
    // Positionen in den Zeilen, Weg-Unterscheidung in Spalten je Weg-Gruppe
    // (identische Wege teilen eine Spalte/Zeile, sonst Weg-Spalten).
    const elWegGruppen = [];
    for (const weg of WEGE) {
      const letzte = elWegGruppen.at(-1);
      if (
        letzte &&
        elAnzeigeIdentisch(vergleich.wege[letzte.at(-1)], vergleich.wege[weg])
      ) {
        letzte.push(weg);
      } else {
        elWegGruppen.push([weg]);
      }
    }
    // Kennzahl 6 (EL-Bezug kumuliert).
    rendereAbschnittEl(
      dokument,
      behaelter,
      elWegGruppen.map((gruppe) => ({
        wege: gruppe,
        el: vergleich.wege[gruppe[0]].el,
      })),
      {
        ...optionen,
        pflegestufe:
          vergleich.wege[WEGE[0]].pflegeheim?.pflegestufe ??
          eingabe.annahmen?.pflegestufe,
        berechnungen: berechnungenFuer('elBezugKumuliert'),
      },
    );

    // Keine veralteten Sections aus einem vorherigen Render mit anderer
    // Gruppierung: Sections leben als fixe ids weiter und werden sonst
    // nie entfernt. (EL und Beteiligung nutzen jetzt die fixen ids
    // `ergebnis-el` / `ergebnis-beteiligung`.)
    for (const id of [
      'ergebnis-el-erbfall',
      'ergebnis-el-schenkung',
      'ergebnis-el-gemischte-schenkung',
      'ergebnis-beteiligung-erbfall',
      'ergebnis-beteiligung-schenkung',
      'ergebnis-beteiligung-gemischte-schenkung',
      'ergebnis-beteiligung-lebzeitig',
    ]) {
      dokument.getElementById?.(id)?.remove?.();
    }

    // Beteiligung des Kindes in EINER Tabelle: Spalten je Weg-Gruppe
    // (identische Wege teilen eine Spalte). Kennzahl 7; der Nachlass (1)
    // steht im eigenen Abschnitt.
    rendereAbschnittBeteiligung(
      dokument,
      behaelter,
      beteiligungWegGruppen.map((gruppe) => ({
        wege: gruppe,
        beteiligung: vergleich.wege[gruppe[0]].beteiligung,
      })),
      {
        ...optionen,
        berechnungen: berechnungenFuer('beteiligungKind'),
      },
    );
  } catch (fehler) {
    const meldung = dokument.createElement('p');
    meldung.className = 'meldung-titel';
    meldung.textContent = 'Ergebnisse konnten nicht berechnet werden.';
    behaelter.append(meldung);
  }
}

async function zeigeKantonsmodell(dokument) {
  const kantonFeld = dokument.getElementById?.('kanton');
  const info = dokument.getElementById?.('kantonmodell-info');
  if (!kantonFeld || !info) return;
  try {
    const { kantonModelle } = await ladeKantonsmodelle();
    const zeige = () => {
      const modell = kantonModelle[kantonFeld.value];
      info.textContent = modell
        ? `Kantonsmodell ${modell.name}: Version ${modell.modellVersion}, Stichtag ${modell.stichtag}`
        : '';
    };
    kantonFeld.addEventListener('change', zeige);
    zeige();
  } catch {
    info.textContent = 'Kantonsmodell konnte nicht geladen werden.';
  }
}

export function starteApp(dokument = globalThis.document) {
  if (!dokument || !dokument.documentElement) return;
  dokument.documentElement.dataset.app = 'bereit';

  const form = dokument.getElementById?.('eingabe-form');
  if (!form) return;

  zeigeKantonsmodell(dokument);

  const bemessungssatzFeld = dokument.getElementById('bemessungssatzModus');
  const satzSichtbarkeit = () =>
    aktualisiereBemessungssatzFeld(dokument, bemessungssatzFeld?.value);
  satzSichtbarkeit();
  bemessungssatzFeld?.addEventListener('change', satzSichtbarkeit);

  const erbjahrAktualisieren = () => aktualisiereErbjahrFeld(dokument, form);
  erbjahrAktualisieren();
  for (const id of ['heimEintrittJahr', 'prognosejahre']) {
    const feld = dokument.getElementById(id);
    feld?.addEventListener('change', erbjahrAktualisieren);
    feld?.addEventListener('input', erbjahrAktualisieren);
  }

  form.addEventListener('submit', async (ereignis) => {
    ereignis.preventDefault();
    const ergebnis = validiereEingabe(sammleRohEingabe(form));

    zeigeListe(
      dokument,
      dokument.getElementById('eingabe-meldungen'),
      'Bitte Eingaben korrigieren:',
      ergebnis.meldungen.map((meldung) => meldung.text),
      'meldung-titel',
    );
    zeigeListe(
      dokument,
      dokument.getElementById('eingabe-hinweise'),
      'Hinweise (ohne Block):',
      ergebnis.hinweise.map((hinweis) => hinweis.text),
      'hinweis-titel',
    );
    if (ergebnis.gueltig) {
      await zeigeErgebnisse(dokument, ergebnis.eingabe);
    }
  });
}

if (typeof document !== 'undefined' && document.documentElement) {
  starteApp(document);
}
