// public/src/main.js — Orchestrierung der Eingabe (Ticket #2.2).
// Zustandsloser Import in Node muss ohne DOM möglich bleiben.

import { validiereEingabe, sichtbareFelder } from './eingabe.js';
import { ladeKantonsmodelle } from './kantone.js';
import { berechneLaufendeKosten } from './engines/laufende-kosten.js';
import { rendereAbschnittLaufendeKosten } from './ui/abschnitt-laufende-kosten.js';
import { berechneTransfer } from './engines/transfer.js';
import { rendereAbschnittTransfer } from './ui/abschnitt-transfer.js';
import { berechnePflegeheim } from './engines/pflegeheim.js';
import { berechneEL } from './engines/el.js';
import { rendereAbschnittPflegeheim } from './ui/abschnitt-pflegeheim.js';
import { berechneBeteiligung } from './engines/beteiligung.js';
import { rendereAbschnittBeteiligung } from './ui/abschnitt-beteiligung.js';
import { berechneVergleich, WEG_LABEL } from './engines/prognose.js';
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
    weg: formWert(form, 'weg'),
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

function aktualisiereSichtbareFelder(dokument, weg) {
  const sichtbar = sichtbareFelder(weg);
  const gegenleistung = dokument.getElementById('feld-gegenleistung');
  if (gegenleistung) gegenleistung.hidden = !sichtbar.gegenleistung;
  const wohnrecht = dokument.getElementById('feld-wohnrecht');
  if (wohnrecht) wohnrecht.hidden = !sichtbar.wohnrecht;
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
    `Weg: ${WEG_LABEL[eingabe.weg] ?? eingabe.weg}`,
    `Übertragung: Jahr ${eingabe.uebertragung.jahr}` +
      (eingabe.weg === 'gemischte-schenkung'
        ? `, Gegenleistung ${formatiereChf(eingabe.uebertragung.gegenleistungChf)}`
        : ''),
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

async function zeigeVergleich(dokument, eingabe) {
  try {
    const { kantonModelle, bund } = await ladeKantonsmodelle();
    const kantonModell = kantonModelle[eingabe.kanton];
    if (!kantonModell) return;
    const vergleich = berechneVergleich({
      eingabe,
      kantonModell,
      bundModell: bund,
    });
    rendereErgebnisse(
      dokument,
      dokument.getElementById('ergebnis'),
      vergleich,
      { stichtag: kantonModell.stichtag },
    );
  } catch (fehler) {
    const behaelter = dokument.getElementById('ergebnis');
    if (!behaelter) return;
    const meldung = dokument.createElement('p');
    meldung.className = 'meldung-titel';
    meldung.textContent = 'Vergleich der Übertragungswege konnte nicht berechnet werden.';
    behaelter.append(meldung);
  }
}

async function zeigeLaufendeKosten(dokument, eingabe) {
  try {
    const { kantonModelle, bund } = await ladeKantonsmodelle();
    const kantonModell = kantonModelle[eingabe.kanton];
    if (!kantonModell) return;
    const ergebnis = berechneLaufendeKosten({
      eingabe,
      kantonModell,
      bundModell: bund,
    });
    rendereAbschnittLaufendeKosten(
      dokument,
      dokument.getElementById('ergebnis'),
      ergebnis,
      { stichtag: kantonModell.stichtag },
    );
  } catch (fehler) {
    const behaelter = dokument.getElementById('ergebnis');
    if (!behaelter) return;
    const meldung = dokument.createElement('p');
    meldung.className = 'meldung-titel';
    meldung.textContent = 'Laufende Kosten konnten nicht berechnet werden.';
    behaelter.append(meldung);
  }
}

async function zeigeTransfer(dokument, eingabe) {
  try {
    const { kantonModelle } = await ladeKantonsmodelle();
    const kantonModell = kantonModelle[eingabe.kanton];
    if (!kantonModell) return;
    const ergebnis = berechneTransfer(eingabe, kantonModell);
    rendereAbschnittTransfer(
      dokument,
      dokument.getElementById('ergebnis'),
      ergebnis,
      { stichtag: kantonModell.stichtag },
    );
  } catch (fehler) {
    const behaelter = dokument.getElementById('ergebnis');
    if (!behaelter) return;
    const meldung = dokument.createElement('p');
    meldung.className = 'meldung-titel';
    meldung.textContent = 'Einmalige Steuern und Abgaben konnten nicht berechnet werden.';
    behaelter.append(meldung);
  }
}

async function zeigePflegeheimUndEl(dokument, eingabe) {
  try {
    const { kantonModelle, bund } = await ladeKantonsmodelle();
    const kantonModell = kantonModelle[eingabe.kanton];
    if (!kantonModell) return;
    const pflegeheim = berechnePflegeheim({ eingabe, bundModell: bund });
    const el = berechneEL({
      eingabe,
      kantonModell,
      bundModell: bund,
    });
    rendereAbschnittPflegeheim(
      dokument,
      dokument.getElementById('ergebnis'),
      { pflegeheim, el },
      { stichtag: kantonModell.stichtag },
    );
  } catch (fehler) {
    const behaelter = dokument.getElementById('ergebnis');
    if (!behaelter) return;
    const meldung = dokument.createElement('p');
    meldung.className = 'meldung-titel';
    meldung.textContent = 'Pflegeheimkosten und EL konnten nicht berechnet werden.';
    behaelter.append(meldung);
  }
}

async function zeigeBeteiligung(dokument, eingabe) {
  try {
    const { kantonModelle, bund } = await ladeKantonsmodelle();
    const kantonModell = kantonModelle[eingabe.kanton];
    if (!kantonModell) return;
    const el = berechneEL({
      eingabe,
      kantonModell,
      bundModell: bund,
    });
    const ergebnis = berechneBeteiligung({
      eingabe,
      bundModell: bund,
      elVerlauf: el,
    });
    rendereAbschnittBeteiligung(
      dokument,
      dokument.getElementById('ergebnis'),
      ergebnis,
      { stichtag: kantonModell.stichtag },
    );
  } catch (fehler) {
    const behaelter = dokument.getElementById('ergebnis');
    if (!behaelter) return;
    const meldung = dokument.createElement('p');
    meldung.className = 'meldung-titel';
    meldung.textContent = 'Beteiligung des Kindes konnte nicht berechnet werden.';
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

  const wegFeld = dokument.getElementById('weg');
  const sichtbarkeit = () => aktualisiereSichtbareFelder(dokument, wegFeld?.value);
  sichtbarkeit();
  wegFeld?.addEventListener('change', sichtbarkeit);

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
      await zeigeVergleich(dokument, ergebnis.eingabe);
      await zeigeLaufendeKosten(dokument, ergebnis.eingabe);
      await zeigeTransfer(dokument, ergebnis.eingabe);
      await zeigePflegeheimUndEl(dokument, ergebnis.eingabe);
      await zeigeBeteiligung(dokument, ergebnis.eingabe);
    } else {
      dokument.getElementById('eingabe-zusammenfassung')?.replaceChildren();
    }
  });
}

if (typeof document !== 'undefined' && document.documentElement) {
  starteApp(document);
}
