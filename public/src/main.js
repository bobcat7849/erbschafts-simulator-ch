// public/src/main.js — Orchestrierung der Eingabe (Ticket #2.2).
// Zustandsloser Import in Node muss ohne DOM möglich bleiben.

import { validiereEingabe } from './eingabe.js';
import { ladeKantonsmodelle } from './kantone.js';
import { rendereAbschnittLaufendeKosten } from './ui/abschnitt-laufende-kosten.js';
import { rendereAbschnittTransfer } from './ui/abschnitt-transfer.js';
import { rendereAbschnittPflegeheim } from './ui/abschnitt-pflegeheim.js';
import { rendereAbschnittBeteiligung } from './ui/abschnitt-beteiligung.js';
import { berechneVergleich, WEG_LABEL, WEGE } from './engines/prognose.js';
import { formatiereChf, rendereErgebnisse } from './ui/ergebnisse.js';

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
      monatOptional: formWert(form, 'heimEintrittMonat'),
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

function zeigeZusammenfassung(dokument, behaelter, eingabe) {
  if (!behaelter) return;
  behaelter.replaceChildren();
  const ueberschrift = dokument.createElement('p');
  ueberschrift.textContent = 'Erkannte Eingaben:';
  ueberschrift.className = 'zusammenfassung-titel';
  const liste = dokument.createElement('ul');

  const zeilen = [
    `Kanton: ${eingabe.kanton}`,
    `Liegenschaft: Verkehrswert ${formatiereChf(eingabe.liegenschaft.verkehrswertChf)}, ` +
      `Steuerwert ${formatiereChf(eingabe.liegenschaft.steuerwertChf)}, ` +
      `Hypothek ${formatiereChf(eingabe.liegenschaft.hypothekChf)}`,
    `Übertragung: Jahr ${eingabe.uebertragung.jahr}, ` +
      `Gegenleistung ${formatiereChf(eingabe.uebertragung.gegenleistungChf)} (gemischte Schenkung)`,
    `Pflegeheim-Eintritt: Jahr ${eingabe.heimEintritt.jahr}` +
      (eingabe.heimEintritt.monatOptional !== null
        ? `, Monat ${eingabe.heimEintritt.monatOptional}`
        : ''),
    'Konstellation: direktes Kind, verwitwet',
    `Finanzlage: AHV/IV ${formatiereChf(eingabe.finanz.ahvIvRenteChfJahr)}, ` +
      `Pensionskasse ${formatiereChf(eingabe.finanz.pkRenteChfJahr)}, ` +
      `übriges Reinvermögen ${formatiereChf(eingabe.finanz.uebrigesReinvermoegenChf)}`,
    `Nutzung: selbstbewohnt, Wohnrecht: ${
      eingabe.nutzung.wohnrecht === 'keins' ? 'keins' : 'Wohnrecht/Niessbrauch'
    }`,
    `Annahmen: Pflegestufe ${eingabe.annahmen.pflegestufe}, ` +
      `Hotellerie-/Betreuungstaxe ${formatiereChf(eingabe.annahmen.hotellerieBetreuungChfTag)}/Tag, ` +
      `Prognosejahre ${eingabe.annahmen.prognosejahre}, ` +
      `Bemessungssatz ${eingabe.annahmen.bemessungssatzModus}` +
      (eingabe.annahmen.bemessungssatzModus === 'eigener-satz'
        ? ` (${eingabe.annahmen.bemessungssatzProzent} %)`
        : ''),
  ];

  for (const zeile of zeilen) {
    const punkt = dokument.createElement('li');
    punkt.textContent = zeile;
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

    // Alle drei Wege werden aus denselben Eingaben berechnet und mit ihren
    // Detailabschnitten ausgewiesen (FR-003, FR-015, design.md §6).
    for (const weg of WEGE) {
      const ergebnis = vergleich.wege[weg];
      const wegOptionen = {
        ...optionen,
        abschnittIdSuffix: `-${weg}`,
        wegLabel: WEG_LABEL[weg],
      };
      rendereAbschnittLaufendeKosten(
        dokument,
        behaelter,
        ergebnis.laufendeKosten,
        wegOptionen,
      );
      rendereAbschnittTransfer(dokument, behaelter, ergebnis.transfer, wegOptionen);
      if (ergebnis.pflegeheim) {
        rendereAbschnittPflegeheim(
          dokument,
          behaelter,
          { pflegeheim: ergebnis.pflegeheim, el: ergebnis.el },
          wegOptionen,
        );
      } else {
        dokument.getElementById?.(`ergebnis-pflegeheim-${weg}`)?.remove?.();
      }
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
      zeigeZusammenfassung(
        dokument,
        dokument.getElementById('eingabe-zusammenfassung'),
        ergebnis.eingabe,
      );
      await zeigeErgebnisse(dokument, ergebnis.eingabe);
    } else {
      dokument.getElementById('eingabe-zusammenfassung')?.replaceChildren();
    }
  });
}

if (typeof document !== 'undefined' && document.documentElement) {
  starteApp(document);
}
