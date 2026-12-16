// public/src/ui/abschnitt-transfer.js — Ergebnis-Abschnitt der Transfer-Engine
// (FR-008, FR-009, FR-010; C-004 Anzeige ganze Franken). DOM-Frei importierbar;
// benötigt ein Dokument-Objekt.

import { rundeChf } from '../eingabe.js';

const WEG_LABEL = {
  erbfall: 'Erbfall',
  schenkung: 'Schenkung',
  'gemischte-schenkung': 'Gemischte Schenkung',
};

function formatiereChf(wert) {
  const gerundet = rundeChf(wert);
  if (!Number.isFinite(gerundet)) return '—';
  return `${new Intl.NumberFormat('de-CH', { maximumFractionDigits: 0 }).format(gerundet)} CHF`;
}

function formatiereProzent(wert) {
  if (!Number.isFinite(wert)) return '—';
  return `${new Intl.NumberFormat('de-CH', { maximumFractionDigits: 2 }).format(wert)} %`;
}

function setzeZeile(dokument, tabelle, label, text, provenance) {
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
export function rendereAbschnittTransfer(dokument, behaelter, ergebnis) {
  if (!dokument || !behaelter || !ergebnis) return;

  let abschnitt = dokument.getElementById?.('ergebnis-transfer');
  if (!abschnitt) {
    abschnitt = dokument.createElement('section');
    abschnitt.id = 'ergebnis-transfer';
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

  const tabelle = dokument.createElement('table');
  tabelle.className = 'tabelle-transfer';

  setzeZeile(
    dokument,
    tabelle,
    'Erb-/Schenkungssteuer',
    `${wertText(ergebnis.erbSchenkungsSteuer.wert)}` +
      (ergebnis.erbSchenkungsSteuer.befreit ? ' (befreit)' : ''),
    ergebnis.erbSchenkungsSteuer,
  );

  setzeZeile(
    dokument,
    tabelle,
    'Steuerbare Zuwendung',
    wertText(ergebnis.steuerbareZuwendung.wert),
    ergebnis.steuerbareZuwendung,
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
    );
    if (gemischt.ausweis) {
      setzeZeile(dokument, tabelle, 'Ausweis', gemischt.ausweis, gemischt.bejaht);
    }
  }

  setzeZeile(
    dokument,
    tabelle,
    'Handänderungssteuer',
    `${wertText(ergebnis.handaenderungssteuer.wert)}` +
      (ergebnis.handaenderungssteuer.befreit ? ' (befreit)' : ''),
    ergebnis.handaenderungssteuer,
  );

  if (ergebnis.notariatsgebuehr) {
    setzeZeile(
      dokument,
      tabelle,
      'Notariatsgebühr',
      wertText(ergebnis.notariatsgebuehr.wert),
      ergebnis.notariatsgebuehr,
    );
  }
  if (ergebnis.grundbuchgebuehr) {
    setzeZeile(
      dokument,
      tabelle,
      'Grundbuchgebühr',
      wertText(ergebnis.grundbuchgebuehr.wert),
      ergebnis.grundbuchgebuehr,
    );
  }

  setzeZeile(
    dokument,
    tabelle,
    'Grundstückgewinnsteuer',
    `Aufschub: ${ergebnis.grundstueckgewinnsteuer.aufschub.wert}`,
    ergebnis.grundstueckgewinnsteuer.aufschub,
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
