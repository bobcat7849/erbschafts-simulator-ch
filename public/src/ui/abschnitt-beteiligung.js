// public/src/ui/abschnitt-beteiligung.js — Ergebnis-Abschnitt der
// Beteiligung des Kindes (FR-014; C-004 Anzeige ganze Franken). DOM-frei
// importierbar; benötigt ein Dokument-Objekt.

import { WEG_LABEL } from '../engines/prognose.js';
import { formatiereChf } from './ergebnisse.js';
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
  const bemessungKopf = dokument.createElement('th');
  bemessungKopf.scope = 'col';
  bemessungKopf.textContent = 'Bemessung';
  kopfZeile.append(bemessungKopf);
  kopf.append(kopfZeile);
  tabelle.append(kopf);

  const zeileFuer = (label, feld, tooltip, bemessung) => {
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
    // Bemessung-Spalte (Nutzerwunsch): wie die Position errechnet wird;
    // für alle Weg-Gruppen gleich.
    const bemessungZelle = dokument.createElement('td');
    bemessungZelle.className = 'bemessung-beteiligung';
    bemessungZelle.textContent = bemessung ?? '';
    zeile.append(bemessungZelle);
    tabelle.append(zeile);
  };

  // Tooltip je Position: Glossar-Definition, wo ein Begriff existiert,
  // sonst eine knappe Erklärung der Position (wie die Spalten-Tooltips
  // der EL-Tabelle).
  const letzteJahre = erste.rueckerstattung.jahre ?? 10;
  const rueckFreibetrag = erste.rueckerstattung.freibetrag ?? 40000;
  zeileFuer(
    'Kumulierte EL-Bezüge',
    'elBezuege',
    'Summe der EL-Ansprüche aller Jahre des Prognosezeitraums (FR-013).',
    'Summe der EL-Ansprüche aller Heimjahre bis vor das Todesjahr (FR-013, E11).',
  );
  zeileFuer(
    `EL-Bezüge der letzten ${letzteJahre} Jahre`,
    'elLetzteJahre',
    `EL-Bezüge in den letzten ${letzteJahre} Jahren vor dem Tod; ` +
      'Bemessungsgrundlage der EL-Rückerstattung (Art. 16a/16b ELG).',
    `EL-Anspruch der letzten ${letzteJahre} Jahre vor dem Tod; Bemessungsgrundlage der Rückerstattung.`,
  );
  zeileFuer(
    'EL-Rückerstattung durch Erben',
    'rueckerstattung',
    findeTerminologieEintrag('EL-Rückerstattung durch Erben')?.definition,
    `Bundesrecht (Art. 16a/16b ELG): min(EL der letzten ${letzteJahre} Jahre, ` +
      `Nachlass − ${new Intl.NumberFormat('de-CH').format(rueckFreibetrag)} Freibetrag) ` +
      '— die Erben schulden die EL, soweit der Nachlass den Freibetrag übersteigt.',
  );
  zeileFuer(
    'Pflichtteil (½ des gesetzlichen Erbanspruchs)',
    'pflichtteil',
    findeTerminologieEintrag('Pflichtteil')?.definition,
    '½ des gesetzlichen Erbanspruchs auf den Nachlass am Todestag ' +
      '(Art. 470/471 ZGB); die lebzeitige Schenkung des Hauses zählt nicht ' +
      '(Art. 579 ZGB: nur Zuwendungen der letzten 5 Jahre vor dem Tod).',
  );
  zeileFuer(
    'Sozialhilfe-Rückgriff (auf Pflichtteil begrenzt)',
    'sozialhilfeRueckgriff',
    findeTerminologieEintrag('Sozialhilfe-Rückgriff')?.definition,
    'Kantonal (SKOS-Richtlinien): Rückerstattung bezogener Sozialhilfe aus ' +
      'dem Nachlass, auf den Pflichtteil begrenzt; geforderter Betrag im ' +
      'Modell als Annahme (hier 0 = keine Sozialhilfe bezogen).',
  );

  abschnitt.append(tabelle);
  // Kumuliert-, Begründungs- und Hinweis-Texte bewusst nicht gerendert
  // (Nutzerentscheidung); die Engine-Felder bleiben erhalten.
}
