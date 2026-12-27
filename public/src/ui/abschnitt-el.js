// public/src/ui/abschnitt-el.js — Ergebnis-Abschnitt Ergänzungsleistungen je
// Übertragungsweg (FR-013; C-004 Anzeige ganze Franken). Die EL-Jahresreihe
// hängt an der Ereignisfolge des Wegs (E9) und wird je Weg gerendert.
// DOM-frei importierbar; benötigt ein Dokument-Objekt.

import { formatiereChf } from './ergebnisse.js';
import { ergaenzeQuellenAusweis } from './quellen.js';
import { erstelleBegriffsLinks } from './terminologie.js';
import { setzeZelle, wertZelle } from './abschnitt-pflegeheim.js';

/**
 * Rendert die EL-Jahresreihe, den kumulierten EL-Bezug und die EL-Hinweise
 * eines Übertragungswegs in den Ergebnisbereich.
 * @param {object} dokument Dokument-Objekt
 * @param {object} behaelter Ergebnisbereich
 * @param {object} el Ergebnis der EL-Engine (`el` des Wegs)
 */
export function rendereAbschnittEl(dokument, behaelter, el, optionen = {}) {
  if (!dokument || !behaelter || !el) return;

  const abschnittId = `ergebnis-el${optionen.abschnittIdSuffix ?? ''}`;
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
  titel.textContent =
    'Ergänzungsleistungen je Jahr' +
    (optionen.pflegestufe !== undefined && optionen.pflegestufe !== null
      ? ` — Pflegestufe ${optionen.pflegestufe}`
      : '') +
    (optionen.wegLabel ? ` — ${optionen.wegLabel}` : '');
  abschnitt.append(titel);

  const begriffe = erstelleBegriffsLinks(dokument, [
    'Ergänzungsleistungen (EL)',
    'Vermögensverzehr',
    'Vermögensschwelle',
    'Vermögensstand',
    'Selbstdefizit',
    'Tagestaxe',
  ]);
  if (begriffe) abschnitt.append(begriffe);

  const elTabelle = dokument.createElement('table');
  elTabelle.className = 'tabelle-el';
  const kopf = dokument.createElement('thead');
  const kopfZeile = dokument.createElement('tr');
  for (const spalte of [
    'Jahr',
    'Vermögensstand (Jahresanfang/-ende)',
    'Vermögen',
    'Tagestaxe',
    'Auslagen',
    'KVG-Prämie',
    'Ausgaben',
    'Renten',
    'Vermögensverzehr',
    'EL-Anspruch',
    'Selbstdefizit',
  ]) {
    const th = dokument.createElement('th');
    th.textContent = spalte;
    kopfZeile.append(th);
  }
  kopf.append(kopfZeile);
  elTabelle.append(kopf);

  const koerper = dokument.createElement('tbody');
  const formatiereStand = (zeile) => {
    const anfang = zeile.vermoegensstandAnfang;
    const ende = zeile.vermoegensstandEnde;
    if (!anfang && !ende) return '—';
    const anfangText = anfang ? formatiereChf(anfang.wert) : '—';
    const endeText = ende ? formatiereChf(ende.wert) : '—';
    return `${anfangText} → ${endeText}`;
  };
  for (const zeile of el.reihe) {
    const tr = dokument.createElement('tr');
    setzeZelle(dokument, tr, String(zeile.jahr));
    setzeZelle(
      dokument,
      tr,
      formatiereStand(zeile),
      zeile.vermoegensstandEnde ?? zeile.vermoegensstandAnfang,
      optionen,
    );
    wertZelle(dokument, tr, zeile.vermoegen, formatiereChf, optionen);
    wertZelle(dokument, tr, zeile.tagestaxeJahr, formatiereChf, optionen);
    wertZelle(dokument, tr, zeile.persoenlicheAuslagen, formatiereChf, optionen);
    wertZelle(dokument, tr, zeile.kvgPraemie, formatiereChf, optionen);
    wertZelle(dokument, tr, zeile.ausgaben, formatiereChf, optionen);
    wertZelle(dokument, tr, zeile.renten, formatiereChf, optionen);
    wertZelle(dokument, tr, zeile.vermoegensverzehr, formatiereChf, optionen);
    wertZelle(dokument, tr, zeile.elAnspruch, formatiereChf, optionen);
    if (zeile.selbstdefizit && Number.isFinite(zeile.selbstdefizit.wert)) {
      wertZelle(dokument, tr, zeile.selbstdefizit, formatiereChf, optionen);
    } else {
      setzeZelle(dokument, tr, '—');
    }
    koerper.append(tr);
  }
  elTabelle.append(koerper);
  abschnitt.append(elTabelle);

  const summe = dokument.createElement('p');
  summe.className = 'summe-el';
  summe.textContent = `EL-Bezug kumuliert: ${formatiereChf(el.kumuliert.wert)}`;
  abschnitt.append(summe);
  ergaenzeQuellenAusweis(dokument, abschnitt, el.kumuliert, optionen);

  if (Array.isArray(el.hinweise) && el.hinweise.length > 0) {
    const liste = dokument.createElement('ul');
    for (const hinweis of el.hinweise) {
      const punkt = dokument.createElement('li');
      punkt.textContent = hinweis.text;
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
