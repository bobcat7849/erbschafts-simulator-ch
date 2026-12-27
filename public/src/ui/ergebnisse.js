// public/src/ui/ergebnisse.js — Vergleichstabelle über alle drei
// Übertragungswege (FR-015, C-004, design.md §6). DOM-frei importierbar.

import { rundeChf } from '../eingabe.js';
import { WEGE, WEG_LABEL } from '../engines/prognose.js';

export function formatiereChf(wert) {
  const gerundet = rundeChf(wert);
  if (!Number.isFinite(gerundet)) return '—';
  return `${new Intl.NumberFormat('de-CH', { maximumFractionDigits: 0 }).format(gerundet)} CHF`;
}

const VERGLEICH_ZEILEN = [
  ['Nachlass', 'nachlass'],
  ['Hausgegenwert bei lebzeitiger Übertragung', 'hausgegenwert'],
  ['Einmalige Steuern/Abgaben', 'einmaligeSteuernAbgaben'],
  ['Laufende Kosten Liegenschaft', 'laufendeKostenKumuliert'],
  ['Heimkosten kumuliert', 'heimkostenKumuliert'],
  ['EL-Bezug kumuliert', 'elBezugKumuliert'],
  ['Beteiligung des Kindes', 'beteiligungKind'],
  ['Endposition am Prognosezeitraum', 'endposition'],
];

/**
 * Rendert die Vergleichstabelle (FR-015) in den Ergebnisbereich. Alle Werte werden nur für die Anzeige auf ganze Franken
 * gerundet (C-004); die Engine-Werte bleiben ungerundet.
 */
export function rendereErgebnisse(dokument, behaelter, vergleich, optionen = {}) {
  if (!dokument || !behaelter || !vergleich) return;

  let abschnitt = dokument.getElementById?.('ergebnis-vergleich');
  if (!abschnitt) {
    abschnitt = dokument.createElement('section');
    abschnitt.id = 'ergebnis-vergleich';
    const disclaimer = behaelter.querySelector?.('.disclaimer');
    if (disclaimer) {
      behaelter.insertBefore(abschnitt, disclaimer);
    } else {
      behaelter.append(abschnitt);
    }
  }
  abschnitt.replaceChildren();

  const titel = dokument.createElement('h3');
  titel.textContent = 'Vergleich der Übertragungswege';
  abschnitt.append(titel);

  const zeitraum = dokument.createElement('p');
  const start = vergleich.heimJahr ?? vergleich.wege?.[WEGE[0]]?.heimJahr;
  const jahreAnzahl = vergleich.prognosejahre;
  zeitraum.textContent = Number.isInteger(start)
    ? `Prognosezeitraum: ${start}–${start + jahreAnzahl - 1} (${jahreAnzahl} Jahre ab Heimeintritt)`
    : `Prognosejahre: ${jahreAnzahl}`;
  abschnitt.append(zeitraum);

  const tabelle = dokument.createElement('table');
  tabelle.className = 'tabelle-vergleich';

  const kopf = dokument.createElement('thead');
  const kopfZeile = dokument.createElement('tr');
  const eckenKopf = dokument.createElement('th');
  eckenKopf.scope = 'col';
  eckenKopf.textContent = 'Kennzahl';
  kopfZeile.append(eckenKopf);
  for (const weg of WEGE) {
    const th = dokument.createElement('th');
    th.scope = 'col';
    th.textContent = WEG_LABEL[weg];
    kopfZeile.append(th);
  }
  kopf.append(kopfZeile);
  tabelle.append(kopf);

  const koerper = dokument.createElement('tbody');
  // Formeln je Kennzahl, eindeutig über alle Wege (z. B. Nachlass: Erbfall
  // enthält das Haus, lebzeitige Wege nicht) — als Tooltip am Zeilenkopf und
  // im einklappbaren Berechnungsblock.
  const formelTexte = {};
  for (const [label, schluessel] of VERGLEICH_ZEILEN) {
    const texte = [];
    for (const weg of WEGE) {
      const formel = vergleich.wege?.[weg]?.summen?.[schluessel]?.quelle;
      if (
        typeof formel === 'string' &&
        formel.trim() !== '' &&
        !texte.includes(formel)
      ) {
        texte.push(formel);
      }
    }
    if (texte.length > 0) formelTexte[schluessel] = texte;
  }
  for (const [label, schluessel] of VERGLEICH_ZEILEN) {
    const zeile = dokument.createElement('tr');
    const kopfZelle = dokument.createElement('th');
    kopfZelle.scope = 'row';
    kopfZelle.textContent = label;
    if (formelTexte[schluessel]) {
      kopfZelle.title = formelTexte[schluessel].join(' · ');
    }
    zeile.append(kopfZelle);
    for (const weg of WEGE) {
      const wertObjekt = vergleich.wege?.[weg]?.summen?.[schluessel];
      const zelle = dokument.createElement('td');
      zelle.textContent = formatiereChf(wertObjekt?.wert);
      if (wertObjekt?.quelle) {
        zelle.title = wertObjekt.stand
          ? `${wertObjekt.quelle} (Stand ${wertObjekt.stand})`
          : wertObjekt.quelle;
      }
      zeile.append(zelle);
    }
    koerper.append(zeile);
  }
  tabelle.append(koerper);
  abschnitt.append(tabelle);

  // Berechnung der Kennzahlen als einklappbarer Block oberhalb der
  // «Quelle und Stichtag»-Ausweise (FR-015): je Kennzahl die Zusammensetzung,
  // je Weg, wenn die Formel je Weg abweicht.
  const berechnungsZeilen = [];
  for (const [label, schluessel] of VERGLEICH_ZEILEN) {
    const texte = formelTexte[schluessel];
    if (texte) berechnungsZeilen.push(`${label}: ${texte.join(' · ')}`);
  }
  if (berechnungsZeilen.length > 0) {
    const berechnung = dokument.createElement('details');
    berechnung.className = 'berechnungs-ausweis';
    const berechnungSummary = dokument.createElement('summary');
    berechnungSummary.textContent = 'Berechnung der Kennzahlen';
    berechnung.append(berechnungSummary);
    const berechnungsListe = dokument.createElement('ul');
    for (const zeile of berechnungsZeilen) {
      const punkt = dokument.createElement('li');
      punkt.textContent = zeile;
      berechnungsListe.append(punkt);
    }
    berechnung.append(berechnungsListe);
    abschnitt.append(berechnung);
  }


  const hinweise = [];
  for (const weg of WEGE) {
    for (const hinweis of vergleich.wege?.[weg]?.hinweise ?? []) {
      if (typeof hinweis.text === 'string' && hinweis.text.trim() !== '') {
        hinweise.push({ weg, ...hinweis });
      }
    }
  }
  if (hinweise.length > 0) {
    const liste = dokument.createElement('ul');
    liste.className = 'vergleich-hinweise';
    for (const hinweis of hinweise) {
      const punkt = dokument.createElement('li');
      punkt.textContent = `${WEG_LABEL[hinweis.weg] ?? hinweis.weg}: ${hinweis.text}`;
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
