// public/src/ui/abschnitt-beteiligung.js — Ergebnis-Abschnitt der
// Beteiligung des Kindes (FR-014; C-004 Anzeige ganze Franken). DOM-frei
// importierbar; benötigt ein Dokument-Objekt.

import { WEG_LABEL } from '../engines/prognose.js';
import { formatiereChf } from './ergebnisse.js';
import { quelleZelle } from './quellen-referenzen.js';
import { findeTerminologieEintrag } from './terminologie.js';

function setzeWertZelle(dokument, zeile, wertObjekt, textOverride, optionen = {}) {
  const zelle = dokument.createElement('td');
  zelle.textContent =
    textOverride ?? formatiereChf(wertObjekt?.wert);
  if (wertObjekt?.quelle) {
    zelle.title = wertObjekt.stand
      ? `${wertObjekt.quelle} (Stand ${wertObjekt.stand})`
      : wertObjekt.quelle;
  }
  zeile.append(zelle);
}

/**
 * Rendert den Nachlass-Abschnitt (Kennzahl 1): Wert je Weg-Gruppe in einer
 * Tabelle plus Berechnungs-Zeile. `gruppen` ist ein Array `{ wege,
 * beteiligung }` (gleiche Gruppierung wie die Beteiligung).
 */
export function rendereAbschnittNachlass(dokument, behaelter, gruppen, optionen = {}) {
  if (
    !dokument ||
    !behaelter ||
    !Array.isArray(gruppen) ||
    gruppen.length === 0
  ) {
    return;
  }

  const abschnittId = 'ergebnis-nachlass';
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
  titel.textContent = '1 · Nachlass';
  abschnitt.append(titel);

  const tabelle = dokument.createElement('table');
  tabelle.className = 'tabelle-nachlass';
  const kopf = dokument.createElement('thead');
  const kopfZeile = dokument.createElement('tr');
  const positionKopf = dokument.createElement('th');
  positionKopf.scope = 'col';
  positionKopf.textContent = 'Position';
  kopfZeile.append(positionKopf);
  for (const gruppe of gruppen) {
    const th = dokument.createElement('th');
    th.scope = 'col';
    th.textContent = gruppe.wege.map((weg) => WEG_LABEL[weg] ?? weg).join(', ');
    kopfZeile.append(th);
  }
  const quelleKopf = dokument.createElement('th');
  quelleKopf.scope = 'col';
  quelleKopf.textContent = 'Quelle';
  kopfZeile.append(quelleKopf);
  kopf.append(kopfZeile);
  tabelle.append(kopf);

  const zeileFuer = (label, feld, titleFunktion, quelle) => {
    const zeile = dokument.createElement('tr');
    const positionKopf = dokument.createElement('th');
    positionKopf.scope = 'row';
    positionKopf.textContent = label;
    const tooltip = titleFunktion?.(gruppen[0].beteiligung);
    if (tooltip) {
      positionKopf.title = tooltip.stand
        ? `${tooltip.quelle} (Stand ${tooltip.stand})`
        : tooltip.quelle;
    }
    zeile.append(positionKopf);
    for (const gruppe of gruppen) {
      setzeWertZelle(dokument, zeile, gruppe.beteiligung[feld], undefined, optionen);
    }
    zeile.append(quelleZelle(dokument, quelle));
    tabelle.append(zeile);
  };

  zeileFuer(
    'Vermögensstand Elternteil am Erbfall (flüssig)',
    'vermoegensstand',
    (beteiligung) => beteiligung.vermoegensstand,
    'ELG Art. 9a Abs. 1',
  );
  zeileFuer(
    'Haus netto im Nachlass',
    'hausImNachlass',
    (beteiligung) => beteiligung.hausImNachlass,
    'ELG Art. 9a Abs. 2',
  );
  zeileFuer(
    'Nachlass',
    'nachlass',
    undefined,
    'ELG Art. 16a/16b; ZGB Art. 470/471',
  );
  abschnitt.append(tabelle);
}

/**
 * Rendert die Beteiligung des Kindes (EL-Bezüge der letzten Jahre,
 * Sozialhilfe-Rückgriff, Verwandtenunterstützung) in EINER Tabelle: Zeile je
 * Position, Spalte je Weg-Gruppe. `gruppen` ist ein Array
 * `{ wege, beteiligung }`.
 */
export function rendereAbschnittBeteiligung(dokument, behaelter, gruppen, optionen = {}) {
  if (
    !dokument ||
    !behaelter ||
    !Array.isArray(gruppen) ||
    gruppen.length === 0
  ) {
    return;
  }

  const abschnittId = 'ergebnis-beteiligung';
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

  const gruppeLabel = (gruppe) =>
    gruppe.wege.map((weg) => WEG_LABEL[weg] ?? weg).join(', ');
  const erste = gruppen[0].beteiligung;

  const titel = dokument.createElement('h3');
  titel.textContent = '7 · Beteiligung des Kindes';
  abschnitt.append(titel);

  const tabelle = dokument.createElement('table');
  tabelle.className = 'tabelle-beteiligung';
  const kopf = dokument.createElement('thead');
  const kopfZeile = dokument.createElement('tr');
  const positionKopf = dokument.createElement('th');
  positionKopf.scope = 'col';
  positionKopf.textContent = 'Position';
  kopfZeile.append(positionKopf);
  for (const gruppe of gruppen) {
    const th = dokument.createElement('th');
    th.scope = 'col';
    th.textContent = gruppeLabel(gruppe);
    kopfZeile.append(th);
  }
  const quelleKopf = dokument.createElement('th');
  quelleKopf.scope = 'col';
  quelleKopf.textContent = 'Quelle';
  kopfZeile.append(quelleKopf);
  kopf.append(kopfZeile);
  tabelle.append(kopf);

  const zeileFuer = (label, feld, tooltip, quelle) => {
    const zeile = dokument.createElement('tr');
    const kopf = dokument.createElement('th');
    kopf.scope = 'row';
    kopf.textContent = label;
    if (tooltip) {
      kopf.title = tooltip;
    }
    zeile.append(kopf);
    for (const gruppe of gruppen) {
      setzeWertZelle(dokument, zeile, gruppe.beteiligung[feld], undefined, optionen);
    }
    zeile.append(quelleZelle(dokument, quelle));
    tabelle.append(zeile);
  };

  // Tooltip je Position: Glossar-Definition, wo ein Begriff existiert,
  // sonst eine knappe Erklärung der Position (wie die Spalten-Tooltips
  // der EL-Tabelle).
  const letzteJahre = erste.rueckerstattung.jahre ?? 10;
  zeileFuer(
    `EL-Bezüge der letzten ${letzteJahre} Jahre (auf Nachlass begrenzt)`,
    'elLetzteJahre',
    `EL-Bezüge in den letzten ${letzteJahre} Jahren vor dem Tod; ` +
      'Bemessungsgrundlage der EL-Rückerstattung (Art. 16a/16b ELG).',
    'ELG Art. 16a/16b; ELV Art. 27a',
  );
  zeileFuer(
    'Sozialhilfe-Rückgriff (auf Nachlass begrenzt)',
    'sozialhilfeRueckgriff',
    findeTerminologieEintrag('Sozialhilfe-Rückgriff')?.definition,
    'SHG BE Art. 42; SHG BE Art. 43; SHG ZH § 28',
  );
  zeileFuer(
    'Verwandtenunterstützung (Summe)',
    'verwandtenunterstuetzung',
    findeTerminologieEintrag('Verwandtenunterstützung')?.definition,
    'ZGB Art. 328; ZGB Art. 329; SKOS-Richtlinien D.4.3',
  );

  abschnitt.append(tabelle);
  // Kumuliert-, Begründungs- und Hinweis-Texte bewusst nicht gerendert
  // (Nutzerentscheidung); die Engine-Felder bleiben erhalten.
}
