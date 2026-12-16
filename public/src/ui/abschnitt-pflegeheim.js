// public/src/ui/abschnitt-pflegeheim.js — Ergebnis-Abschnitt Heimkosten und
// Ergänzungsleistungen (FR-012, FR-013; C-004 Anzeige ganze Franken). DOM-frei
// importierbar; benötigt ein Dokument-Objekt.

import { rundeChf } from '../eingabe.js';

function formatiereChf(wert) {
  const gerundet = rundeChf(wert);
  if (!Number.isFinite(gerundet)) return '—';
  return `${new Intl.NumberFormat('de-CH', { maximumFractionDigits: 0 }).format(gerundet)} CHF`;
}

function formatiereChfTag(wert) {
  if (!Number.isFinite(wert)) return '—';
  return `${new Intl.NumberFormat('de-CH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(wert)} CHF/Tag`;
}

function setzeZelle(dokument, zeile, text, quelle, stand) {
  const zelle = dokument.createElement('td');
  zelle.textContent = text;
  if (quelle) {
    zelle.title = stand ? `${quelle} (Stand ${stand})` : quelle;
  }
  zeile.append(zelle);
}

function wertZelle(dokument, zeile, wertObjekt, formatiere) {
  setzeZelle(
    dokument,
    zeile,
    formatiere(wertObjekt.wert),
    wertObjekt.quelle,
    wertObjekt.stand,
  );
}

function setzeZeile(dokument, tabelle, label, wertObjekt, formatiere) {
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
  zeile.append(kopf, zelle);
  tabelle.append(zeile);
}

/**
 * Rendert die Heimkosten-Aufschlüsselung und die EL-Jahresreihe.
 * @param {object} dokument Dokument-Objekt
 * @param {object} behaelter Ergebnisbereich
 * @param {{ pflegeheim: object, el: object }} ergebnis
 */
export function rendereAbschnittPflegeheim(dokument, behaelter, ergebnis) {
  if (!dokument || !behaelter || !ergebnis?.pflegeheim || !ergebnis?.el) return;

  let abschnitt = dokument.getElementById?.('ergebnis-pflegeheim');
  if (!abschnitt) {
    abschnitt = dokument.createElement('section');
    abschnitt.id = 'ergebnis-pflegeheim';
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
    `Pflegeheimkosten und Ergänzungsleistungen — Pflegestufe ${ergebnis.pflegeheim.pflegestufe}`;
  abschnitt.append(titel);

  const heim = ergebnis.pflegeheim;
  const heimTabelle = dokument.createElement('table');
  heimTabelle.className = 'tabelle-pflegeheim';
  setzeZeile(dokument, heimTabelle, 'OKP-Beitrag', heim.okpBeitrag, formatiereChfTag);
  setzeZeile(
    dokument,
    heimTabelle,
    `Anerkannte Pflegekosten (Faktor ${heim.anerkanntePflegekosten.faktor}${heim.anerkanntePflegekosten.annahme ? ', Modellannahme' : ''})`,
    heim.anerkanntePflegekosten,
    formatiereChfTag,
  );
  setzeZeile(
    dokument,
    heimTabelle,
    `Eigenanteil (max. ${formatiereChfTag(heim.eigenanteil.deckel).replace(' CHF/Tag', '')})${heim.eigenanteil.gedeckelt ? ', gedeckelt' : ''}`,
    heim.eigenanteil,
    formatiereChfTag,
  );
  setzeZeile(
    dokument,
    heimTabelle,
    'Restfinanzierung',
    heim.restfinanzierung,
    formatiereChfTag,
  );
  setzeZeile(
    dokument,
    heimTabelle,
    'Hotellerie-/Betreuungstaxe (zulasten Bewohner)',
    heim.hotellerieBetreuung,
    formatiereChfTag,
  );
  abschnitt.append(heimTabelle);

  const elTitel = dokument.createElement('h4');
  elTitel.textContent = 'Ergänzungsleistungen je Jahr';
  abschnitt.append(elTitel);

  const elTabelle = dokument.createElement('table');
  elTabelle.className = 'tabelle-el';
  const kopf = dokument.createElement('thead');
  const kopfZeile = dokument.createElement('tr');
  for (const spalte of [
    'Jahr',
    'Vermögen',
    'Tagestaxe',
    'Auslagen',
    'KVG-Prämie',
    'Ausgaben',
    'Renten',
    'Vermögensverzehr',
    'EL-Anspruch',
  ]) {
    const th = dokument.createElement('th');
    th.textContent = spalte;
    kopfZeile.append(th);
  }
  kopf.append(kopfZeile);
  elTabelle.append(kopf);

  const koerper = dokument.createElement('tbody');
  for (const zeile of ergebnis.el.reihe) {
    const tr = dokument.createElement('tr');
    setzeZelle(dokument, tr, String(zeile.jahr));
    wertZelle(dokument, tr, zeile.vermoegen, formatiereChf);
    wertZelle(dokument, tr, zeile.tagestaxeJahr, formatiereChf);
    wertZelle(dokument, tr, zeile.persoenlicheAuslagen, formatiereChf);
    wertZelle(dokument, tr, zeile.kvgPraemie, formatiereChf);
    wertZelle(dokument, tr, zeile.ausgaben, formatiereChf);
    wertZelle(dokument, tr, zeile.renten, formatiereChf);
    wertZelle(dokument, tr, zeile.vermoegensverzehr, formatiereChf);
    wertZelle(dokument, tr, zeile.elAnspruch, formatiereChf);
    koerper.append(tr);
  }
  elTabelle.append(koerper);
  abschnitt.append(elTabelle);

  const summe = dokument.createElement('p');
  summe.className = 'summe-el';
  summe.textContent = `EL-Bezug kumuliert: ${formatiereChf(ergebnis.el.kumuliert.wert)}`;
  abschnitt.append(summe);

  if (Array.isArray(ergebnis.el.hinweise) && ergebnis.el.hinweise.length > 0) {
    const liste = dokument.createElement('ul');
    for (const hinweis of ergebnis.el.hinweise) {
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
