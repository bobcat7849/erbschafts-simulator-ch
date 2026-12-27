// public/src/ui/abschnitt-beteiligung.js — Ergebnis-Abschnitt der
// Beteiligung des Kindes (FR-014; C-004 Anzeige ganze Franken). DOM-frei
// importierbar; benötigt ein Dokument-Objekt.

import { WEG_LABEL } from '../engines/prognose.js';
import { formatiereChf, haengeBerechnungAn } from './ergebnisse.js';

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
  kopf.append(kopfZeile);
  tabelle.append(kopf);

  const zeileFuer = (label, feld, titleFunktion) => {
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
    tabelle.append(zeile);
  };

  zeileFuer('Vermögensstand am Erbfall (flüssig)', 'vermoegensstand', (beteiligung) =>
    beteiligung.vermoegensstand,
  );
  zeileFuer('Haus netto im Nachlass', 'hausImNachlass', (beteiligung) =>
    beteiligung.hausImNachlass,
  );
  zeileFuer('Nachlass', 'nachlass');
  abschnitt.append(tabelle);
}

/**
 * Rendert die Beteiligung des Kindes (EL-Bezüge, EL-Rückerstattung,
 * Pflichtteil, Sozialhilfe-Rückgriff und Hinweis-Bausteine) in EINER Tabelle:
 * Zeile je Position, Spalte je Weg-Gruppe. `gruppen` ist ein Array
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
  const mehrereGruppen = gruppen.length > 1;

  const titel = dokument.createElement('h3');
  titel.textContent = '7 · Beteiligung des Kindes';
  abschnitt.append(titel);

  // Kumuliert-Zeile: bei einer Gruppe wie bisher, sonst je Gruppe.
  const vergleich = dokument.createElement('p');
  vergleich.className = 'summe-beteiligung';
  vergleich.textContent =
    'EL-Bezüge kumuliert: ' +
    (mehrereGruppen
      ? gruppen
          .map(
            (gruppe) =>
              `${gruppeLabel(gruppe)} ${formatiereChf(gruppe.beteiligung.elBezuege.wert)}`,
          )
          .join(' · ')
      : `${formatiereChf(erste.elBezuege.wert)} · ` +
        `EL-Rückerstattung durch Erben: ${formatiereChf(erste.rueckerstattung.wert)}`);
  vergleich.title = erste.elBezuege.quelle
    ? `${erste.elBezuege.quelle} (Stand ${erste.elBezuege.stand})`
    : '';
  abschnitt.append(vergleich);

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
  kopf.append(kopfZeile);
  tabelle.append(kopf);

  const zeileFuer = (label, feld, textFunktion) => {
    const zeile = dokument.createElement('tr');
    const kopf = dokument.createElement('th');
    kopf.scope = 'row';
    kopf.textContent = label;
    zeile.append(kopf);
    for (const gruppe of gruppen) {
      const wertObjekt = gruppe.beteiligung[feld];
      const textOverride = textFunktion ? textFunktion(gruppe.beteiligung) : undefined;
      setzeWertZelle(dokument, zeile, wertObjekt, textOverride, optionen);
    }
    tabelle.append(zeile);
  };

  zeileFuer('Kumulierte EL-Bezüge', 'elBezuege');
  zeileFuer(
    `EL-Bezüge der letzten ${erste.rueckerstattung.jahre ?? 10} Jahre`,
    'elLetzteJahre',
  );
  zeileFuer('EL-Rückerstattung durch Erben', 'rueckerstattung', (beteiligung) =>
    `${formatiereChf(beteiligung.rueckerstattung.wert)} — ${beteiligung.rueckerstattung.begruendung ?? ''}`,
  );
  zeileFuer('Pflichtteil (½ des gesetzlichen Erbanspruchs)', 'pflichtteil');
  zeileFuer(
    'Sozialhilfe-Rückgriff (auf Pflichtteil begrenzt)',
    'sozialhilfeRueckgriff',
    (beteiligung) =>
      `${formatiereChf(beteiligung.sozialhilfeRueckgriff.wert)}` +
      (beteiligung.sozialhilfeRueckgriff.begrenzt
        ? ` (gefordert ${formatiereChf(beteiligung.sozialhilfeRueckgriff.gefordert)}, begrenzt auf den Pflichtteil)`
        : ''),
  );

  abschnitt.append(tabelle);

  for (const gruppe of gruppen) {
    const begruendung = gruppe.beteiligung.rueckerstattung.begruendung ??
      gruppe.beteiligung.sozialhilfeRueckgriff.hinweis ?? '';
    if (begruendung === '') continue;
    const begruendungP = dokument.createElement('p');
    begruendungP.className = 'begruendung-beteiligung';
    begruendungP.textContent = mehrereGruppen
      ? `${gruppeLabel(gruppe)}: ${begruendung}`
      : begruendung;
    abschnitt.append(begruendungP);
  }

  for (const gruppe of gruppen) {
    if (
      Array.isArray(gruppe.beteiligung.hinweise) &&
      gruppe.beteiligung.hinweise.length > 0
    ) {
      const liste = dokument.createElement('ul');
      for (const hinweis of gruppe.beteiligung.hinweise) {
        const punkt = dokument.createElement('li');
        punkt.textContent = mehrereGruppen
          ? `${gruppeLabel(gruppe)}: ${hinweis.text}`
          : hinweis.text;
        if (hinweis.quelle) {
          punkt.title = hinweis.stand
            ? `${hinweis.quelle} (Stand ${hinweis.stand})`
            : hinweis.quelle;
        }
        liste.append(punkt);
      }
      abschnitt.append(liste);
    }
  }
  haengeBerechnungAn(dokument, abschnitt, optionen);
}
