// public/src/ui/abschnitt-el.js — Ergebnis-Abschnitt Ergänzungsleistungen:
// EINE Tabelle über alle Übertragungswege, Zeilen je Jahr × Weg-Gruppe
// (identische Wege teilen eine Zeile) (FR-013; C-004 Anzeige ganze Franken).
// DOM-frei importierbar; benötigt ein Dokument-Objekt.

import { formatiereChf } from './ergebnisse.js';
import { dedupliziereAusweise, ergaenzeQuellenAusweis } from './quellen.js';
import { findeTerminologieEintrag } from './terminologie.js';
import { WEG_LABEL } from '../engines/prognose.js';
import { setzeZelle, wertZelle } from './abschnitt-pflegeheim.js';

/**
 * Rendert die EL-Jahresreihe aller Weg-Gruppen in EINER Tabelle: Zeilen
 * je Jahr × Weg-Gruppe (identische Wege teilen eine Zeile), Spalten wie
 * zuvor. `elGruppen` ist ein Array `{ wege, el }`.
 * @param {object} dokument Dokument-Objekt
 * @param {object} behaelter Ergebnisbereich
 * @param {Array} elGruppen Weg-Gruppen mit EL-Ergebnis je Gruppe
 */
export function rendereAbschnittEl(dokument, behaelter, elGruppen, optionen = {}) {
  if (
    !dokument ||
    !behaelter ||
    !Array.isArray(elGruppen) ||
    elGruppen.length === 0
  ) {
    return;
  }

  const abschnittId = 'ergebnis-el';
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
  const mehrereGruppen = elGruppen.length > 1;

  const titel = dokument.createElement('h3');
  titel.textContent =
    'Ergänzungsleistungen je Jahr' +
    (optionen.pflegestufe !== undefined && optionen.pflegestufe !== null
      ? ` — Pflegestufe ${optionen.pflegestufe}`
      : '');
  abschnitt.append(titel);

  const elTabelle = dokument.createElement('table');
  elTabelle.className = 'tabelle-el';
  const kopf = dokument.createElement('thead');
  const kopfZeile = dokument.createElement('tr');
  // Tooltip je Spaltenkopf: Glossar-Definition, wo ein Begriff existiert,
  // sonst eine knappe Erklärung der Spaltenbedeutung.
  const spaltenTooltips = {
    'Weg': 'Übertragungsweg bzw. Gruppe von Wegen mit identischem EL-Verlauf.',
    'Jahr':
      'Kalenderjahr des Prognosezeitraums (Heimeintrittsjahr bis Erbjahr, E11).',
    'Vermögensstand (Jahresanfang/-ende)':
      findeTerminologieEintrag('Vermögensstand')?.definition,
    'Vermögen':
      'Massgebendes Vermögen der Vermögensschwelle (Art. 9a ELG): Vermögensstand plus Liegenschaft netto nach Hypothek, solange der Elternteil Eigentümer ist; eine bewohnte Liegenschaft bleibt ganz ausser Acht.',
    'Tagestaxe': findeTerminologieEintrag('Tagestaxe')?.definition,
    'Auslagen':
      'Persönliche Auslagen des Bewohners, kantonaler Satz pro Monat × 12 Monate (Art. 10 Abs. 2 ELG).',
    'KVG-Prämie':
      'Grundversicherungs-Prämie nach KVG, als anerkannte Ausgabe mit Bundes-Default gerechnet (Modellannahme).',
    'Ausgaben':
      'Summe der anerkannten Ausgaben: Tagestaxe + persönliche Auslagen + KVG-Prämie (Art. 10 ELG).',
    'Renten':
      'Summe aus AHV/IV-Rente und Pensionskassenrente (FR-006, FR-013).',
    'Vermögensverzehr':
      findeTerminologieEintrag('Vermögensverzehr')?.definition,
    'EL-Anspruch':
      'EL-Anspruch des Jahres: anerkannte Ausgaben abzüglich anrechenbarer Einnahmen (Renten und Vermögensverzehr); nur mit Vermögen unter der Schwelle (Art. 9a und 10 ELG).',
    'Selbstdefizit': findeTerminologieEintrag('Selbstdefizit')?.definition,
  };
  const spalten = mehrereGruppen
    ? ['Weg', 'Jahr', 'Vermögensstand (Jahresanfang/-ende)', 'Vermögen', 'Tagestaxe', 'Auslagen', 'KVG-Prämie', 'Ausgaben', 'Renten', 'Vermögensverzehr', 'EL-Anspruch', 'Selbstdefizit']
    : ['Jahr', 'Vermögensstand (Jahresanfang/-ende)', 'Vermögen', 'Tagestaxe', 'Auslagen', 'KVG-Prämie', 'Ausgaben', 'Renten', 'Vermögensverzehr', 'EL-Anspruch', 'Selbstdefizit'];
  for (const spalte of spalten) {
    const th = dokument.createElement('th');
    th.textContent = spalte;
    const tooltip = spaltenTooltips[spalte];
    if (tooltip) th.title = tooltip;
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
  // Zeilen je Jahr × Weg-Gruppe; identische Wege teilen eine Zeile.
  const jahre = [
    ...new Set(
      elGruppen.flatMap((gruppe) =>
        gruppe.el.reihe.map((zeile) => zeile.jahr),
      ),
    ),
  ].sort((a, b) => a - b);
  for (const jahr of jahre) {
    for (const gruppe of elGruppen) {
      const zeile = gruppe.el.reihe.find((r) => r.jahr === jahr);
      if (!zeile) continue;
      const tr = dokument.createElement('tr');
      if (mehrereGruppen) {
        setzeZelle(dokument, tr, gruppeLabel(gruppe));
      }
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
  }
  elTabelle.append(koerper);
  abschnitt.append(elTabelle);
  dedupliziereAusweise(dokument, elTabelle);

  // Kumulierter EL-Bezug je Weg-Gruppe, mit Quelle-Ausweis.
  const summe = dokument.createElement('p');
  summe.className = 'summe-el';
  summe.textContent =
    'EL-Bezug kumuliert: ' +
    elGruppen
      .map((gruppe) => `${gruppeLabel(gruppe)} ${formatiereChf(gruppe.el.kumuliert.wert)}`)
      .join(' · ');
  abschnitt.append(summe);
  for (const gruppe of elGruppen) {
    ergaenzeQuellenAusweis(dokument, abschnitt, gruppe.el.kumuliert, optionen);
  }

  for (const gruppe of elGruppen) {
    if (Array.isArray(gruppe.el.hinweise) && gruppe.el.hinweise.length > 0) {
      const liste = dokument.createElement('ul');
      for (const hinweis of gruppe.el.hinweise) {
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
}
