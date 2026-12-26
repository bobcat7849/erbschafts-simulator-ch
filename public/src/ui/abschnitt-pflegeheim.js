// public/src/ui/abschnitt-pflegeheim.js — Ergebnis-Abschnitt Pflegeheimkosten
// (FR-012; C-004 Anzeige ganze Franken). Die Heimkosten sind weg-unabhängig
// (die Engine kennt den Übertragungsweg nicht) und werden einmal gerendert.
// Die EL-Jahresreihe lebt in abschnitt-el.js, weil sie je Weg unterschiedlich
// ist. DOM-frei importierbar; benötigt ein Dokument-Objekt.

import { formatiereChf } from './ergebnisse.js';
import { ergaenzeQuellenAusweis } from './quellen.js';
import { erstelleBegriffsLinks } from './terminologie.js';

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
  if (provenance) {
    ergaenzeQuellenAusweis(dokument, zelle, provenance, optionen);
  }
  zeile.append(zelle);
}

export function wertZelle(dokument, zeile, wertObjekt, formatiere, optionen = {}) {
  setzeZelle(dokument, zeile, formatiere(wertObjekt.wert), wertObjekt, optionen);
}

function setzeZeile(dokument, tabelle, label, wertObjekt, formatiere, optionen = {}) {
  const zeile = dokument.createElement('tr');
  const kopf = dokument.createElement('th');
  kopf.scope = 'row';
  kopf.textContent = label;
  const zelle = dokument.createElement('td');
  zelle.textContent = formatiere(wertObjekt.wert);
  if (wertObjekt.quelle) {
    zelle.title = wertObjekt.stand
      ? `${wertObjekt.quelle} (Stand ${wertObjekt.stand})`
      : wertObjekt.quelle;
  }
  ergaenzeQuellenAusweis(dokument, zelle, wertObjekt, optionen);
  zeile.append(kopf, zelle);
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
  titel.textContent = `Pflegeheimkosten — Pflegestufe ${pflegeheim.pflegestufe}`;
  abschnitt.append(titel);

  const begriffe = erstelleBegriffsLinks(dokument, [
    'Pflegestufe',
    'Pflegebeitrag nach Plateaus',
    'Eigenanteil Pflege',
    'Restfinanzierung',
    'Tagestaxe',
    'Hotellerietaxe',
    'Betreuungstaxe',
  ]);
  if (begriffe) abschnitt.append(begriffe);

  const heimTabelle = dokument.createElement('table');
  heimTabelle.className = 'tabelle-pflegeheim';
  setzeZeile(dokument, heimTabelle, 'OKP-Beitrag', pflegeheim.okpBeitrag, formatiereChfTag, optionen);
  setzeZeile(
    dokument,
    heimTabelle,
    `Anerkannte Pflegekosten (Faktor ${pflegeheim.anerkanntePflegekosten.faktor}${pflegeheim.anerkanntePflegekosten.annahme ? ', Modellannahme' : ''})`,
    pflegeheim.anerkanntePflegekosten,
    formatiereChfTag,
    optionen,
  );
  setzeZeile(
    dokument,
    heimTabelle,
    `Eigenanteil (max. ${formatiereChfTag(pflegeheim.eigenanteil.deckel).replace(' CHF/Tag', '')})${pflegeheim.eigenanteil.gedeckelt ? ', gedeckelt' : ''}`,
    pflegeheim.eigenanteil,
    formatiereChfTag,
    optionen,
  );
  setzeZeile(
    dokument,
    heimTabelle,
    'Restfinanzierung',
    pflegeheim.restfinanzierung,
    formatiereChfTag,
    optionen,
  );
  setzeZeile(
    dokument,
    heimTabelle,
    'Hotellerie-/Betreuungstaxe (zulasten Bewohner)',
    pflegeheim.hotellerieBetreuung,
    formatiereChfTag,
    optionen,
  );
  abschnitt.append(heimTabelle);
}
