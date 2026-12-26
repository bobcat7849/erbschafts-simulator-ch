// public/src/ui/ergebnisse.js — Vergleichstabelle über alle drei
// Übertragungswege und handgerenderte SVG-Zeitreihe (FR-015, C-004,
// design.md §6). DOM-frei importierbar; die SVG-Funktion ist rein
// Daten→Markup und ohne Dokument testbar.

import { rundeChf } from '../eingabe.js';
import { WEGE, WEG_LABEL } from '../engines/prognose.js';
import { ergaenzeQuellenAusweis } from './quellen.js';
import { erstelleBegriffsLinks } from './terminologie.js';

const FARBEN = {
  erbfall: '#1f4e79',
  schenkung: '#2e7d32',
  'gemischte-schenkung': '#8a5a00',
};

export function formatiereChf(wert) {
  const gerundet = rundeChf(wert);
  if (!Number.isFinite(gerundet)) return '—';
  return `${new Intl.NumberFormat('de-CH', { maximumFractionDigits: 0 }).format(gerundet)} CHF`;
}

const VERGLEICH_ZEILEN = [
  ['Einmalige Steuern/Abgaben', 'einmaligeSteuernAbgaben'],
  ['Laufende Kosten kumuliert', 'laufendeKostenKumuliert'],
  ['EL-Bezug kumuliert', 'elBezugKumuliert'],
  ['Beteiligung des Kindes', 'beteiligungKind'],
  ['Endposition am Prognosezeitraum', 'endposition'],
];

/**
 * Vergleicht zwei Engine-Ergebnisse (reine Datenobjekte) auf Inhaltsgleichheit.
 * Die Engines sind zustandslose reine Funktionen; gleiches JSON heisst
 * gleicher Inhalt. Genutzt, um weg-unabhängige Abschnitte einmal statt
 * dreimal zu rendern.
 */
export function ergebnisseIdentisch(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Baut die Liste «Unterschiede zwischen den Wegen» (FR-015): Kennzahlen mit
 * abweichenden Werten werden je Weg aufgeschlüsselt, identische Kennzahlen
 * erscheinen einmal mit dem gemeinsamen Wert (keine Wiederholung).
 */
export function erstelleUnterschiedeListe(dokument, vergleich) {
  if (!dokument || typeof dokument.createElement !== 'function' || !vergleich?.wege) {
    return null;
  }
  const zeilenTexte = [];
  for (const [label, schluessel] of VERGLEICH_ZEILEN) {
    const formatiert = WEGE.map(
      (weg) => formatiereChf(vergleich.wege?.[weg]?.summen?.[schluessel]?.wert),
    );
    if (formatiert.every((wert) => wert === formatiert[0])) {
      zeilenTexte.push(`${label}: in allen Wegen gleich (${formatiert[0]})`);
    } else {
      zeilenTexte.push(
        `${label}: ` +
          WEGE.map(
            (weg, index) => `${WEG_LABEL[weg]} ${formatiert[index]}`,
          ).join(' · '),
      );
    }
  }
  const behaelter = dokument.createElement('div');
  behaelter.className = 'vergleich-unterschiede';
  const titel = dokument.createElement('h4');
  titel.textContent = 'Unterschiede zwischen den Wegen';
  behaelter.append(titel);
  const liste = dokument.createElement('ul');
  for (const text of zeilenTexte) {
    const punkt = dokument.createElement('li');
    punkt.textContent = text;
    liste.append(punkt);
  }
  behaelter.append(liste);
  return behaelter;
}

function svgZahl(wert) {
  return Number.isFinite(wert) ? Math.round(wert * 100) / 100 : 0;
}

/**
 * Rendert die SVG-Zeitreihe (drei Kurven, Jahrespunkte, deutsche
 * Beschriftung) als String. Keine Bibliothek, keine externen Referenzen.
 *
 * @param {object} vergleich Ergebnis von `berechneVergleich`
 * @param {{ breite?: number, hoehe?: number }} [optionen]
 * @returns {string} SVG-Markup
 */
export function rendereSvgZeitreihe(vergleich, optionen = {}) {
  const breite = optionen.breite ?? 640;
  const hoehe = optionen.hoehe ?? 320;
  const wege = vergleich?.wege ?? {};
  const reihen = WEGE.map((weg) => ({
    weg,
    label: WEG_LABEL[weg],
    reihe: wege[weg]?.reihe ?? [],
  }));
  const jahre = [];
  for (const { reihe } of reihen) {
    for (const zeile of reihe) {
      if (!jahre.includes(zeile.jahr)) jahre.push(zeile.jahr);
    }
  }
  jahre.sort((a, b) => a - b);

  const links = 64;
  const rechts = 16;
  const oben = 24;
  const unten = 48;
  const innenBreite = breite - links - rechts;
  const innenHoehe = hoehe - oben - unten;

  const werte = [];
  for (const { reihe } of reihen) {
    for (const zeile of reihe) {
      const wert = zeile.kumulierteKosten?.wert;
      if (Number.isFinite(wert)) werte.push(wert);
    }
  }
  let min = werte.length > 0 ? Math.min(...werte) : 0;
  let max = werte.length > 0 ? Math.max(...werte) : 1;
  if (min > 0) min = 0;
  if (min === max) max = min + 1;

  const xVon = (jahr) => {
    if (jahre.length <= 1) return links + innenBreite / 2;
    const index = jahre.indexOf(jahr);
    return links + (index * innenBreite) / (jahre.length - 1);
  };
  const yVon = (wert) =>
    oben + innenHoehe - ((wert - min) / (max - min)) * innenHoehe;

  const teile = [];
  teile.push(
    `<svg class="zeitreihe-svg" viewBox="0 0 ${breite} ${hoehe}" role="img" aria-label="Zeitreihe der kumulierten Nettokosten je Übertragungsweg">`,
  );
  teile.push(
    '<title>Jahresprognose: kumulierte Nettokosten je Übertragungsweg</title>',
  );
  teile.push(
    `<line class="achse" x1="${links}" y1="${oben + innenHoehe}" x2="${links + innenBreite}" y2="${oben + innenHoehe}" stroke="#888" stroke-width="1"/>`,
  );
  teile.push(
    `<line class="achse" x1="${links}" y1="${oben}" x2="${links}" y2="${oben + innenHoehe}" stroke="#888" stroke-width="1"/>`,
  );
  teile.push(
    `<text class="achse-label" x="${links}" y="${oben - 8}">Kumulierte Nettokosten (CHF)</text>`,
  );
  teile.push(
    `<text class="achse-label" x="${links + innenBreite}" y="${hoehe - 10}" text-anchor="end">Jahr</text>`,
  );
  teile.push(
    `<text class="achse-wert" x="${links - 6}" y="${oben + 4}" text-anchor="end">${Math.round(max)}</text>`,
  );
  teile.push(
    `<text class="achse-wert" x="${links - 6}" y="${oben + innenHoehe}" text-anchor="end">${Math.round(min)}</text>`,
  );

  for (const jahr of jahre) {
    const x = svgZahl(xVon(jahr));
    teile.push(
      `<text class="achse-jahr" x="${x}" y="${oben + innenHoehe + 18}" text-anchor="middle">${jahr}</text>`,
    );
  }

  for (const { weg, label, reihe } of reihen) {
    const punkte = [];
    for (const zeile of reihe) {
      const wert = zeile.kumulierteKosten?.wert;
      if (!Number.isFinite(wert)) continue;
      punkte.push(`${svgZahl(xVon(zeile.jahr))},${svgZahl(yVon(wert))}`);
    }
    teile.push(`<g class="kurve" data-weg="${weg}">`);
    teile.push(
      `<polyline class="kurve-linie" fill="none" stroke="${FARBEN[weg]}" stroke-width="2" points="${punkte.join(' ')}"/>`,
    );
    for (const zeile of reihe) {
      const wert = zeile.kumulierteKosten?.wert;
      if (!Number.isFinite(wert)) continue;
      const x = svgZahl(xVon(zeile.jahr));
      const y = svgZahl(yVon(wert));
      const ganz = rundeChf(wert);
      teile.push(
        `<circle class="kurve-punkt" cx="${x}" cy="${y}" r="4" fill="${FARBEN[weg]}" data-wert="${ganz}"><title>${label} ${zeile.jahr}: ${formatiereChf(wert)}</title></circle>`,
      );
    }
    teile.push('</g>');
  }

  const legendeY = hoehe - 12;
  let legendeX = links;
  teile.push('<g class="legende">');
  for (const { weg, label } of reihen) {
    teile.push(
      `<rect x="${legendeX}" y="${legendeY - 10}" width="12" height="12" fill="${FARBEN[weg]}"/>`,
    );
    teile.push(
      `<text class="legende-text" x="${legendeX + 16}" y="${legendeY}">${label}</text>`,
    );
    legendeX += 148;
  }
  teile.push('</g>');
  teile.push('</svg>');
  return teile.join('');
}

/**
 * Rendert die Vergleichstabelle (FR-015) und die SVG-Zeitreihe in den
 * Ergebnisbereich. Alle Werte werden nur für die Anzeige auf ganze Franken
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

  if (optionen.stichtag) {
    const stichtag = dokument.createElement('p');
    stichtag.className = 'stichtag-hinweis';
    stichtag.textContent = `Kantonsmodell-Stichtag: ${optionen.stichtag}`;
    abschnitt.append(stichtag);
  }

  // Die Fachbegriffe sind in den Abschnitten verlinkt, wo sie relevant sind
  // (Transfer, laufende Kosten, Pflegeheim/EL, Beteiligung); hier bleibt nur
  // der Prognosezeitraum, der ausschliesslich hier gezeigt wird.
  const begriffe = erstelleBegriffsLinks(dokument, ['Prognosezeitraum']);
  if (begriffe) abschnitt.append(begriffe);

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
  for (const [label, schluessel] of VERGLEICH_ZEILEN) {
    const zeile = dokument.createElement('tr');
    const kopfZelle = dokument.createElement('th');
    kopfZelle.scope = 'row';
    kopfZelle.textContent = label;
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
      ergaenzeQuellenAusweis(dokument, zelle, wertObjekt, optionen);
      zeile.append(zelle);
    }
    koerper.append(zeile);
  }
  tabelle.append(koerper);
  abschnitt.append(tabelle);

  const unterschiede = erstelleUnterschiedeListe(dokument, vergleich);
  if (unterschiede) abschnitt.append(unterschiede);

  const zeitreihe = dokument.createElement('div');
  zeitreihe.className = 'zeitreihe';
  zeitreihe.innerHTML = rendereSvgZeitreihe(vergleich);
  abschnitt.append(zeitreihe);

  // Berechnung der Kennzahlen als einklappbarer Block oberhalb der
  // «Quelle und Stichtag»-Ausweise (FR-015): je Kennzahl die Zusammensetzung.
  const ersteSummen = vergleich.wege?.[WEGE[0]]?.summen ?? {};
  const berechnungsZeilen = [];
  for (const [label, schluessel] of VERGLEICH_ZEILEN) {
    const formel = typeof ersteSummen[schluessel]?.quelle === 'string'
      ? ersteSummen[schluessel].quelle
      : '';
    if (formel.trim() !== '') berechnungsZeilen.push(`${label}: ${formel}`);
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

  for (const weg of WEGE) {
    const kumulierte = vergleich.wege?.[weg]?.reihe?.[0]?.kumulierteKosten;
    if (kumulierte) {
      ergaenzeQuellenAusweis(dokument, abschnitt, kumulierte, optionen);
    }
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
