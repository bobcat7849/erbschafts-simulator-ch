// public/src/ui/abschnitt-laufende-kosten.js — Ergebnis-Abschnitt der
// Laufende-Kosten-Engine (FR-011, E6, C-002, C-004). Anzeige rundet ganze Franken.

import { rundeChf } from '../eingabe.js';
import { ergaenzeQuellenAusweis } from './quellen.js';
import { erstelleBegriffsLinks } from './terminologie.js';

const EIGENTUEMER_LABEL = {
  elternteil: 'Elternteil',
  kind: 'Kind',
};

function formatiereChf(wert) {
  const gerundet = rundeChf(wert);
  if (!Number.isFinite(gerundet)) return '—';
  return `${new Intl.NumberFormat('de-CH', { maximumFractionDigits: 0 }).format(gerundet)} CHF`;
}

function setzeZelle(dokument, zeile, text, provenance, optionen = {}) {
  const zelle = dokument.createElement('td');
  zelle.textContent = text;
  if (provenance?.quelle) {
    zelle.title = provenance.stand
      ? `${provenance.quelle} (Stand ${provenance.stand})`
      : provenance.quelle;
  }
  if (provenance) {
    ergaenzeQuellenAusweis(dokument, zelle, provenance, optionen);
  }
  zeile.append(zelle);
}

/**
 * Rendert die Jahresreihe der laufenden Kosten je Jahr und Eigentümer in den
 * Ergebnisbereich. DOM-Frei importierbar; benötigt ein Dokument-Objekt.
 */
export function rendereAbschnittLaufendeKosten(dokument, behaelter, ergebnis, optionen = {}) {
  if (!dokument || !behaelter) return;

  let abschnitt = dokument.getElementById?.('ergebnis-laufende-kosten');
  if (!abschnitt) {
    abschnitt = dokument.createElement('section');
    abschnitt.id = 'ergebnis-laufende-kosten';
    const disclaimer = behaelter.querySelector?.('.disclaimer');
    if (disclaimer) {
      behaelter.insertBefore(abschnitt, disclaimer);
    } else {
      behaelter.append(abschnitt);
    }
  }
  abschnitt.replaceChildren();

  const titel = dokument.createElement('h3');
  titel.textContent = 'Laufende Kosten je Jahr und Eigentümer';
  abschnitt.append(titel);

  const begriffe = erstelleBegriffsLinks(dokument, [
    'Liegenschaftssteuer',
    'Vermögenssteuer',
    'Eigenmietwert',
    'Steuerwert',
    'Verkehrswert',
  ]);
  if (begriffe) abschnitt.append(begriffe);

  const tabelle = dokument.createElement('table');
  tabelle.className = 'tabelle-laufende-kosten';
  const kopf = dokument.createElement('thead');
  const kopfZeile = dokument.createElement('tr');
  for (const spalte of [
    'Jahr',
    'Eigentümer',
    'Liegenschaftssteuer',
    'Vermögenssteuer-Effekt',
    'Eigenmietwert-Effekt',
    'Unterhalt/Versicherung',
    'Gesamt',
    'Hinweis',
  ]) {
    const th = dokument.createElement('th');
    th.textContent = spalte;
    kopfZeile.append(th);
  }
  kopf.append(kopfZeile);
  tabelle.append(kopf);

  const koerper = dokument.createElement('tbody');
  for (const zeile of ergebnis.reihe) {
    const tr = dokument.createElement('tr');
    setzeZelle(dokument, tr, String(zeile.jahr));
    setzeZelle(dokument, tr, EIGENTUEMER_LABEL[zeile.eigentuemer] ?? zeile.eigentuemer);
    for (const komponente of [
      zeile.liegenschaftssteuer,
      zeile.vermoegenssteuerEffekt,
      zeile.eigenmietwertEffekt,
      zeile.unterhaltsVersicherung,
      zeile.gesamt,
    ]) {
      setzeZelle(
        dokument,
        tr,
        formatiereChf(komponente.wert),
        komponente,
        optionen,
      );
    }
    setzeZelle(dokument, tr, zeile.kennzeichnung?.text ?? '');
    koerper.append(tr);
  }
  tabelle.append(koerper);
  abschnitt.append(tabelle);

  const summen = dokument.createElement('p');
  summen.className = 'summe-laufende-kosten';
  summen.textContent =
    `Kumuliert: Elternteil ${formatiereChf(ergebnis.kumuliert.elternteil.wert)} · ` +
    `Kind ${formatiereChf(ergebnis.kumuliert.kind.wert)} · ` +
    `Gesamt ${formatiereChf(ergebnis.kumuliert.gesamt.wert)}`;
  abschnitt.append(summen);
  for (const summe of [
    ergebnis.kumuliert.elternteil,
    ergebnis.kumuliert.kind,
    ergebnis.kumuliert.gesamt,
  ]) {
    ergaenzeQuellenAusweis(dokument, abschnitt, summe, optionen);
  }
}
