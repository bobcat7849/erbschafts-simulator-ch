// public/src/ui/abschnitt-pflegeheim.js — Ergebnis-Abschnitt Pflegeheimkosten
// (FR-012; C-004 Anzeige ganze Franken). Die Heimkosten sind weg-unabhängig
// (die Engine kennt den Übertragungsweg nicht) und werden einmal gerendert.
// Die EL-Jahresreihe lebt in abschnitt-el.js, weil sie je Weg unterschiedlich
// ist. DOM-frei importierbar; benötigt ein Dokument-Objekt.

import { formatiereChf } from './ergebnisse.js';
import { quelleZelle } from './quellen-referenzen.js';

const QUELLEN_JE_FELD = {
  anerkanntePflegekosten: 'ELG Art. 10 Abs. 2',
  okpBeitrag: 'KLV Art. 7a Abs. 3',
  eigenanteil: 'KVG Art. 25a Abs. 5 / KLV Art. 7c',
  restfinanzierung: 'KVG Art. 25a Abs. 5 / KLV Art. 7c',
};

export function formatiereChfTag(wert) {
  if (!Number.isFinite(wert)) return '—';
  return `${new Intl.NumberFormat('de-CH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(wert)} CHF/Tag`;
}

export function setzeZelle(dokument, zeile, text, provenance, optionen = {}) {
  const zelle = dokument.createElement('td');
  zelle.textContent = text;
  if (provenance?.quelle) {
    zelle.title = provenance.stand
      ? `${provenance.quelle} (Stand ${provenance.stand})`
      : provenance.quelle;
  }
  zeile.append(zelle);
}

export function wertZelle(dokument, zeile, wertObjekt, formatiere, optionen = {}) {
  setzeZelle(dokument, zeile, formatiere(wertObjekt.wert), wertObjekt, optionen);
}

function setzeZeile(dokument, tabelle, label, wertObjekte, formatiere, optionen = {}) {
  const zeile = dokument.createElement('tr');
  const kopf = dokument.createElement('th');
  kopf.scope = 'row';
  kopf.textContent = label;
  zeile.append(kopf);
  for (const wertObjekt of Array.isArray(wertObjekte) ? wertObjekte : [wertObjekte]) {
    const zelle = dokument.createElement('td');
    zelle.textContent = formatiere(wertObjekt.wert);
    if (wertObjekt.quelle) {
      zelle.title = wertObjekt.stand
        ? `${wertObjekt.quelle} (Stand ${wertObjekt.stand})`
        : wertObjekt.quelle;
    }
    zeile.append(zelle);
  }
  tabelle.append(zeile);
}

/**
 * Rendert die Heimkosten-Aufschlüsselung (OKP-Beitrag, anerkannte
 * Pflegekosten, Eigenanteil, Restfinanzierung, Hotellerie-/Betreuungstaxe)
 * ohne Weg-Zusatz — die Werte sind in allen Übertragungswegen identisch.
 * @param {object} dokument Dokument-Objekt
 * @param {object} behaelter Ergebnisbereich
 * @param {object} pflegeheim Ergebnis der Pflegeheim-Engine
 */
export function rendereAbschnittPflegeheim(dokument, behaelter, pflegeheim, optionen = {}) {
  if (!dokument || !behaelter || !pflegeheim) return;

  const abschnittId = 'ergebnis-pflegeheim';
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
  titel.textContent = '5 · Pflegeheimkosten';
  abschnitt.append(titel);

  // Zweite Spalte mit der Maximalstufe 12 (Nutzerwunsch), wenn das
  // Ergebnis mitgereicht wird; dritte Spalte: wer trägt die Kosten.
  const maxStufe = optionen.pflegeheimMaxStufe ?? null;
  const spalten = maxStufe
    ? [
        `Stufe ${pflegeheim.pflegestufe} (gewählt)`,
        `Stufe ${maxStufe.pflegestufe} (maximal)`,
      ]
    : [`Stufe ${pflegeheim.pflegestufe} (gewählt)`];
  const zeileWerte = (feld) =>
    maxStufe ? [pflegeheim[feld], maxStufe[feld]] : [pflegeheim[feld]];
  // Wer trägt die Position (FR-012; Restfinanzierung Art. 25a Abs. 5 KVG).
  const ZULASTEN = {
    okpBeitrag: 'OKP (Krankenversicherung)',
    anerkanntePflegekosten: 'OKP + Bewohner + Kanton (Aufteilung)',
    eigenanteil: 'Bewohner',
    restfinanzierung: 'Kanton/Gemeinde',
    hotellerieBetreuung: 'Bewohner',
    totalTag: 'Bewohner',
    totalJahr: 'Bewohner',
  };

  const heimTabelle = dokument.createElement('table');
  heimTabelle.className = 'tabelle-pflegeheim';
  const kopf = dokument.createElement('thead');
  const kopfZeile = dokument.createElement('tr');
  const positionKopf = dokument.createElement('th');
  positionKopf.scope = 'col';
  positionKopf.textContent = 'Position';
  kopfZeile.append(positionKopf);
  for (const spalte of spalten) {
    const th = dokument.createElement('th');
    th.scope = 'col';
    th.textContent = spalte;
    kopfZeile.append(th);
  }
  const zulastenKopf = dokument.createElement('th');
  zulastenKopf.scope = 'col';
  zulastenKopf.textContent = 'Zulasten';
  kopfZeile.append(zulastenKopf);
  const quelleKopf = dokument.createElement('th');
  quelleKopf.scope = 'col';
  quelleKopf.textContent = 'Quelle';
  kopfZeile.append(quelleKopf);
  kopf.append(kopfZeile);
  heimTabelle.append(kopf);

  const zeileMitZulasten = (label, feld, formatiere, labelAnhang = '') => {
    const zeile = dokument.createElement('tr');
    const kopf = dokument.createElement('th');
    kopf.scope = 'row';
    kopf.textContent = label + labelAnhang;
    zeile.append(kopf);
    for (const wertObjekt of zeileWerte(feld)) {
      const zelle = dokument.createElement('td');
      zelle.textContent = formatiere(wertObjekt.wert);
      if (wertObjekt.quelle) {
        zelle.title = wertObjekt.stand
          ? `${wertObjekt.quelle} (Stand ${wertObjekt.stand})`
          : wertObjekt.quelle;
      }
      zeile.append(zelle);
    }
    const zulastenZelle = dokument.createElement('td');
    zulastenZelle.textContent = ZULASTEN[feld] ?? '';
    zeile.append(zulastenZelle);
    zeile.append(quelleZelle(dokument, QUELLEN_JE_FELD[feld] ?? '—'));
    heimTabelle.append(zeile);
  };

  zeileMitZulasten(
    'Anerkannte Pflegekosten',
    'anerkanntePflegekosten',
    formatiereChfTag,
    ` (Faktor ${pflegeheim.anerkanntePflegekosten.faktor}${pflegeheim.anerkanntePflegekosten.annahme ? ', Modellannahme' : ''})`,
  );
  zeileMitZulasten('OKP-Beitrag', 'okpBeitrag', formatiereChfTag);
  zeileMitZulasten(
    'Eigenanteil',
    'eigenanteil',
    formatiereChfTag,
    ` (max. ${formatiereChfTag(pflegeheim.eigenanteil.deckel).replace(' CHF/Tag', '')})${pflegeheim.eigenanteil.gedeckelt ? ', gedeckelt' : ''}`,
  );
  zeileMitZulasten('Restfinanzierung', 'restfinanzierung', formatiereChfTag);
  zeileMitZulasten(
    'Hotellerie-/Betreuungstaxe',
    'hotellerieBetreuung',
    formatiereChfTag,
    ' (zulasten Bewohner)',
  );
  if (pflegeheim.totalTag) {
    zeileMitZulasten('Total Bewohner pro Tag', 'totalTag', formatiereChfTag);
  }
  if (pflegeheim.totalJahr) {
    zeileMitZulasten(
      'Total pro Jahr',
      'totalJahr',
      formatiereChf,
      ' (zulasten Bewohner, 365 Tage)',
    );
  }
  abschnitt.append(heimTabelle);
}
