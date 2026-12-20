// public/src/ui/abschnitt-transfer.js — Ergebnis-Abschnitt der Transfer-Engine
// (FR-008, FR-009, FR-010; C-004 Anzeige ganze Franken). DOM-Frei importierbar;
// benötigt ein Dokument-Objekt.

import { WEG_LABEL } from '../engines/prognose.js';
import { formatiereChf } from './ergebnisse.js';
import { ergaenzeQuellenAusweis } from './quellen.js';
import { erstelleBegriffsLinks } from './terminologie.js';

function formatiereProzent(wert) {
  if (!Number.isFinite(wert)) return '—';
  return `${new Intl.NumberFormat('de-CH', { maximumFractionDigits: 2 }).format(wert)} %`;
}

function setzeZeile(dokument, tabelle, label, text, provenance, optionen = {}) {
  const zeile = dokument.createElement('tr');
  const kopf = dokument.createElement('th');
  kopf.scope = 'row';
  kopf.textContent = label;
  const zelle = dokument.createElement('td');
  zelle.textContent = text;
  if (provenance?.quelle) {
    zelle.title = provenance.stand
      ? `${provenance.quelle} (Stand ${provenance.stand})`
      : provenance.quelle;
  }
  ergaenzeQuellenAusweis(dokument, zelle, provenance, optionen);
  zeile.append(kopf, zelle);
  tabelle.append(zeile);
}

function wertText(wert) {
  return typeof wert === 'number' ? formatiereChf(wert) : String(wert ?? '—');
}

/**
 * Rendert die einmaligen Steuern und Abgaben eines Übertragungswegs in den
 * Ergebnisbereich (ersetzt einen früheren Transfer-Abschnitt).
 */
export function rendereAbschnittTransfer(dokument, behaelter, ergebnis, optionen = {}) {
  if (!dokument || !behaelter || !ergebnis) return;

  const abschnittId = `ergebnis-transfer${optionen.abschnittIdSuffix ?? ''}`;
  let abschnitt = dokument.getElementById?.(abschnittId);
  if (!abschnitt) {
    abschnitt = dokument.createElement('section');
    abschnitt.id = abschnittId;
    const disclaimer = behaelter.querySelector?.('.disclaimer');
    if (disclaimer) {
      behaelter.insertBefore(abschnitt, disclaimer);
    } else {
      behaelter.append(abschnitt);
    }
  }
  abschnitt.replaceChildren();

  const titel = dokument.createElement('h3');
  titel.textContent = `Einmalige Steuern und Abgaben — ${WEG_LABEL[ergebnis.weg] ?? ergebnis.weg}`;
  abschnitt.append(titel);

  const begriffe = erstelleBegriffsLinks(dokument, [
    'Erbfall',
    'Schenkung',
    'Gemischte Schenkung',
    'Erbschaftssteuer',
    'Schenkungssteuer',
    'Bemessungssatz',
    'Steuerwert',
    'Verkehrswert',
    'Handänderungssteuer',
    'Grundstückgewinnsteuer',
  ]);
  if (begriffe) abschnitt.append(begriffe);

  const tabelle = dokument.createElement('table');
  tabelle.className = 'tabelle-transfer';

  setzeZeile(
    dokument,
    tabelle,
    'Erb-/Schenkungssteuer',
    `${wertText(ergebnis.erbSchenkungsSteuer.wert)}` +
      (ergebnis.erbSchenkungsSteuer.befreit ? ' (befreit)' : ''),
    ergebnis.erbSchenkungsSteuer,
    optionen,
  );

  setzeZeile(
    dokument,
    tabelle,
    'Steuerbare Zuwendung',
    wertText(ergebnis.steuerbareZuwendung.wert),
    ergebnis.steuerbareZuwendung,
    optionen,
  );

  if (ergebnis.gemischteSchenkung) {
    const gemischt = ergebnis.gemischteSchenkung;
    setzeZeile(
      dokument,
      tabelle,
      'Gemischte Schenkung',
      `${gemischt.bejaht.wert ? 'bejaht' : 'verneint'} · ` +
        `Differenz ${wertText(gemischt.differenz.wert)}` +
        (gemischt.differenzProzent
          ? ` (${formatiereProzent(gemischt.differenzProzent.wert)})`
          : ''),
      gemischt.bejaht,
      optionen,
    );
    if (gemischt.ausweis) {
      setzeZeile(dokument, tabelle, 'Ausweis', gemischt.ausweis, gemischt.bejaht, optionen);
    }
  }

  setzeZeile(
    dokument,
    tabelle,
    'Handänderungssteuer',
    `${wertText(ergebnis.handaenderungssteuer.wert)}` +
      (ergebnis.handaenderungssteuer.befreit ? ' (befreit)' : ''),
    ergebnis.handaenderungssteuer,
    optionen,
  );

  if (ergebnis.notariatsgebuehr) {
    setzeZeile(
      dokument,
      tabelle,
      'Notariatsgebühr',
      wertText(ergebnis.notariatsgebuehr.wert),
      ergebnis.notariatsgebuehr,
      optionen,
    );
  }
  if (ergebnis.grundbuchgebuehr) {
    setzeZeile(
      dokument,
      tabelle,
      'Grundbuchgebühr',
      wertText(ergebnis.grundbuchgebuehr.wert),
      ergebnis.grundbuchgebuehr,
      optionen,
    );
  }

  setzeZeile(
    dokument,
    tabelle,
    'Grundstückgewinnsteuer',
    `Aufschub: ${ergebnis.grundstueckgewinnsteuer.aufschub.wert}`,
    ergebnis.grundstueckgewinnsteuer.aufschub,
    optionen,
  );

  abschnitt.append(tabelle);

  const zusatzHinweise = [
    ergebnis.grundstueckgewinnsteuer.hinweis,
    ergebnis.grundstueckgewinnsteuer.latenteSteuerHinweis,
  ].filter((text) => typeof text === 'string' && text.trim() !== '');

  if (zusatzHinweise.length > 0) {
    const liste = dokument.createElement('ul');
    for (const text of zusatzHinweise) {
      const punkt = dokument.createElement('li');
      punkt.textContent = text;
      liste.append(punkt);
    }
    abschnitt.append(liste);
  }
}
