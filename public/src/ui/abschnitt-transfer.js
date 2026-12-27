// public/src/ui/abschnitt-transfer.js — Ergebnis-Abschnitt der Transfer-Engine
// (FR-008, FR-009, FR-010; C-004 Anzeige ganze Franken). Eine gemeinsame
// Tabelle über alle drei Übertragungswege: Zeilen = Vereinigung der
// Positionen, Spalte je Weg, fehlende Positionen «—». DOM-frei importierbar;
// benötigt ein Dokument-Objekt.

import { WEG_LABEL } from '../engines/prognose.js';
import { formatiereChf } from './ergebnisse.js';
import { quelleZelle } from './quellen-referenzen.js';
import { findeTerminologieEintrag } from './terminologie.js';

const QUELLEN_JE_POSITION = {
  'Steuerbare Zuwendung': 'ESchG BE Art. 8; ESchG ZH § 11',
  'Erb-/Schenkungssteuer': 'ESchG BE Art. 9; ESchG ZH § 11',
  Handänderungssteuer: 'HG BE; NotGebV ZH',
  Notariatsgebühr: 'NotGebV ZH',
  Grundbuchgebühr: 'NotGebV ZH',
  Grundstückgewinnsteuer: 'ESchG BE Art. 8; ESchG ZH § 11',
};

function formatiereProzent(wert) {
  if (!Number.isFinite(wert)) return '—';
  return `${new Intl.NumberFormat('de-CH', { maximumFractionDigits: 2 }).format(wert)} %`;
}

function wertText(wert) {
  return typeof wert === 'number' ? formatiereChf(wert) : String(wert ?? '—');
}

/**
 * Baut die Positionen (label/text/provenance) eines Transfer-Ergebnisses.
 * Reine Funktion, ohne DOM — die Reihenfolge entspricht der früheren
 * Weg-Tabelle.
 */
export function baueTransferZeilen(ergebnis) {
  const zeilen = [
    {
      label: 'Verkehrswert',
      text: wertText(ergebnis.verkehrswert.wert),
      provenance: ergebnis.verkehrswert,
    },
    {
      label: 'Hypothek',
      text: wertText(ergebnis.hypothek.wert),
      provenance: ergebnis.hypothek,
    },
    {
      label: 'Hausgegenwert bei lebzeitiger Übertragung',
      text: wertText(ergebnis.hausgegenwert.wert),
      provenance: ergebnis.hausgegenwert,
    },
    {
      label: 'Steuerbare Zuwendung',
      text: wertText(ergebnis.steuerbareZuwendung.wert),
      provenance: ergebnis.steuerbareZuwendung,
    },
    {
      label: 'Erb-/Schenkungssteuer',
      text: `${wertText(ergebnis.erbSchenkungsSteuer.wert)}` +
        (ergebnis.erbSchenkungsSteuer.befreit ? ' (befreit)' : ''),
      provenance: ergebnis.erbSchenkungsSteuer,
    },
  ];
  // Position «Gemischte Schenkung» entfernt (Nutzerwunsch); die Begründung
  // des verneinten Falls bleibt als Hinweis unter der Tabelle (T4.12b).
  zeilen.push({
    label: 'Handänderungssteuer',
    text: `${wertText(ergebnis.handaenderungssteuer.wert)}` +
      (ergebnis.handaenderungssteuer.befreit ? ' (befreit)' : ''),
    provenance: ergebnis.handaenderungssteuer,
  });
  if (ergebnis.notariatsgebuehr) {
    zeilen.push({
      label: 'Notariatsgebühr',
      text: wertText(ergebnis.notariatsgebuehr.wert),
      provenance: ergebnis.notariatsgebuehr,
    });
  }
  if (ergebnis.grundbuchgebuehr) {
    zeilen.push({
      label: 'Grundbuchgebühr',
      text: wertText(ergebnis.grundbuchgebuehr.wert),
      provenance: ergebnis.grundbuchgebuehr,
    });
  }
  zeilen.push({
    label: 'Grundstückgewinnsteuer',
    text: `Aufschub: ${ergebnis.grundstueckgewinnsteuer.aufschub.wert}`,
    provenance: ergebnis.grundstueckgewinnsteuer.aufschub,
  });
  return zeilen;
}

function setzeZelle(dokument, zeile, text, provenance, optionen) {
  const zelle = dokument.createElement('td');
  zelle.textContent = text;
  if (provenance?.quelle) {
    zelle.title = provenance.stand
      ? `${provenance.quelle} (Stand ${provenance.stand})`
      : provenance.quelle;
  }
  zeile.append(zelle);
}

/**
 * Rendert die einmaligen Steuern und Abgaben aller Übertragungswege in
 * einer gemeinsamen Tabelle: Spalte je Weg, Zeile je Position.
 * @param {object} dokument Dokument-Objekt
 * @param {object} behaelter Ergebnisbereich
 * @param {Array} transfers Transfer-Ergebnisse je Weg (Reihenfolge = WEGE)
 */
export function rendereAbschnittTransfer(dokument, behaelter, transfers, optionen = {}) {
  if (
    !dokument || !behaelter ||
    !Array.isArray(transfers) || transfers.length === 0
  ) {
    return;
  }

  const abschnittId = 'ergebnis-transfer';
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
  titel.textContent = '2, 3 · Einmalige Steuern und Abgaben — alle Übertragungswege';
  abschnitt.append(titel);

  const zeilenJeWeg = transfers.map((transfer) => ({
    weg: transfer.weg,
    zeilen: baueTransferZeilen(transfer),
  }));

  const tabelle = dokument.createElement('table');
  tabelle.className = 'tabelle-transfer';
  const kopf = dokument.createElement('thead');
  const kopfZeile = dokument.createElement('tr');
  const eckenKopf = dokument.createElement('th');
  eckenKopf.scope = 'col';
  eckenKopf.textContent = 'Position';
  kopfZeile.append(eckenKopf);
  for (const { weg } of zeilenJeWeg) {
    const th = dokument.createElement('th');
    th.scope = 'col';
    th.textContent = WEG_LABEL[weg] ?? weg;
    kopfZeile.append(th);
  }
  const quelleKopf = dokument.createElement('th');
  quelleKopf.scope = 'col';
  quelleKopf.textContent = 'Quelle';
  kopfZeile.append(quelleKopf);
  kopf.append(kopfZeile);
  tabelle.append(kopf);

  const koerper = dokument.createElement('tbody');
  const reihenfolge = [];
  for (const { zeilen } of zeilenJeWeg) {
    for (const zeile of zeilen) {
      if (!reihenfolge.some((eintrag) => eintrag.label === zeile.label)) {
        reihenfolge.push(zeile);
      }
    }
  }
  for (const vorlage of reihenfolge) {
    const zeile = dokument.createElement('tr');
    const kopf = dokument.createElement('th');
    kopf.scope = 'row';
    kopf.textContent = vorlage.label;
    // Tooltip mit der Erklärung, wenn die Position einen Glossarbegriff hat.
    const eintrag = findeTerminologieEintrag(vorlage.label);
    if (eintrag?.definition) kopf.title = eintrag.definition;
    zeile.append(kopf);
    for (const { weg, zeilen } of zeilenJeWeg) {
      const treffer = zeilen.find((eintrag) => eintrag.label === vorlage.label);
      setzeZelle(
        dokument,
        zeile,
        treffer ? treffer.text : '—',
        treffer ? treffer.provenance : null,
        optionen,
      );
    }
    zeile.append(quelleZelle(dokument, QUELLEN_JE_POSITION[vorlage.label] ?? '—'));
    koerper.append(zeile);
  }
  tabelle.append(koerper);
  abschnitt.append(tabelle);

  // Hinweise unter der Tabelle: nur der gemischte-Schenkungs-Hinweis
  // (verneint: entgeltlicher Erwerb, Bemessung nach Verkehrswert) — die
  // GGSt-Hinweise (Aufschub, latente Steuer) sind entfernt (Nutzerwunsch).
  const zusatzTexte = new Set();
  for (const transfer of transfers) {
    const text = transfer.gemischteSchenkung?.hinweis;
    if (typeof text === 'string' && text.trim() !== '') zusatzTexte.add(text);
  }
  if (zusatzTexte.size > 0) {
    const liste = dokument.createElement('ul');
    for (const text of zusatzTexte) {
      const punkt = dokument.createElement('li');
      punkt.textContent = text;
      liste.append(punkt);
    }
    abschnitt.append(liste);
  }
}
