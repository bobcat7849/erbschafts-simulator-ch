// public/src/main.js — Orchestrierung der Eingabe (Ticket #2.2).
// Zustandsloser Import in Node muss ohne DOM möglich bleiben.

import { validiereEingabe } from './eingabe.js';
import { ladeKantonsmodelle } from './kantone.js';
import { rendereAbschnittLaufendeKosten } from './ui/abschnitt-laufende-kosten.js';
import { rendereAbschnittTransfer } from './ui/abschnitt-transfer.js';
import { rendereAbschnittPflegeheim } from './ui/abschnitt-pflegeheim.js';
import { rendereAbschnittEl } from './ui/abschnitt-el.js';
import { rendereAbschnittBeteiligung } from './ui/abschnitt-beteiligung.js';
import { berechneVergleich, WEG_LABEL, WEGE } from './engines/prognose.js';
import { laufendeKostenAnzeigeIdentisch, rendereErgebnisse } from './ui/ergebnisse.js';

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
    erbfall: {
      jahr: formWert(form, 'erbfallJahr'),
    },
    finanz: {
      ahvIvRenteChfJahr: formWert(form, 'ahvIvRenteChfJahr'),
      pkRenteChfJahr: formWert(form, 'pkRenteChfJahr'),
      uebrigesReinvermoegenChf: formWert(form, 'uebrigesReinvermoegenChf'),
    },
    nutzung: {
      wohnrecht: formWert(form, 'wohnrecht'),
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

    // Weg-unabhängige Abschnitte einmal statt dreimal: die Pflegeheim-Engine
    // kennt den Übertragungsweg nicht, die laufenden Kosten hängen nur über
    // einen vorbehaltenen Wohnrecht vom Weg ab (FR-011, FR-012).
    const ersteErgebnis = vergleich.wege[WEGE[0]];
    const laufendeIdentisch =
      Boolean(ersteErgebnis?.laufendeKosten) &&
      WEGE.every((weg) =>
        laufendeKostenAnzeigeIdentisch(
          vergleich.wege[weg]?.laufendeKosten,
          ersteErgebnis.laufendeKosten,
        ),
      );
    // Der Behälter wird zwischen zwei Berechnungen nie geleert: beim Wechsel
    // zwischen identisch (eine unsuffixierte Section) und unterschiedlich
    // (drei suffixierte) entfernen wir die jeweils andere Variante, sonst
    // blieben Werte der vorherigen Berechnung stehen.
    if (laufendeIdentisch) {
      for (const weg of WEGE) {
        dokument.getElementById?.(`ergebnis-laufende-kosten-${weg}`)?.remove?.();
      }
      rendereAbschnittLaufendeKosten(
        dokument,
        behaelter,
        ersteErgebnis.laufendeKosten,
        optionen,
      );
    } else {
      dokument.getElementById?.('ergebnis-laufende-kosten')?.remove?.();
    }
    // Die Pflegeheim-Engine kennt den Weg nicht — bei Erbfall vor Heimeintritt
    // hat nur dieser Weg kein Ergebnis; dann nehmen wir das eines anderen Wegs
    // (die Werte sind wegen der weg-unabhängigen Engine identisch).
    const pflegeheimIrgendeinWeg = WEGE.map(
      (weg) => vergleich.wege[weg]?.pflegeheim,
    ).find(Boolean);
    if (ersteErgebnis?.pflegeheim) {
      rendereAbschnittPflegeheim(
        dokument,
        behaelter,
        pflegeheimIrgendeinWeg,
        optionen,
      );
    } else {
      dokument.getElementById?.('ergebnis-pflegeheim')?.remove?.();
    }

    // Einmalige Steuern und Abgaben in einer gemeinsamen Tabelle über alle
    // Wege (FR-008–FR-010): Zeile je Position, Spalte je Weg.
    rendereAbschnittTransfer(
      dokument,
      behaelter,
      WEGE.map((weg) => vergleich.wege[weg].transfer),
      optionen,
    );

    // Je Weg unterschiedlich: EL (Ereignisfolge, E9) und
    // Beteiligung des Kindes (FR-013, FR-014).
    for (const weg of WEGE) {
      const ergebnis = vergleich.wege[weg];
      const wegOptionen = {
        ...optionen,
        abschnittIdSuffix: `-${weg}`,
        wegLabel: WEG_LABEL[weg],
      };
      if (!laufendeIdentisch) {
        rendereAbschnittLaufendeKosten(
          dokument,
          behaelter,
          ergebnis.laufendeKosten,
          wegOptionen,
        );
      }
      rendereAbschnittEl(dokument, behaelter, ergebnis.el, {
        ...wegOptionen,
        pflegestufe:
          ergebnis.pflegeheim?.pflegestufe ?? eingabe.annahmen?.pflegestufe,
      });
      rendereAbschnittBeteiligung(
        dokument,
        behaelter,
        ergebnis.beteiligung,
        wegOptionen,
      );
    }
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
