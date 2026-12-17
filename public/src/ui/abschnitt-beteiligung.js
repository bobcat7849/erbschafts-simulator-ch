// public/src/ui/abschnitt-beteiligung.js — Ergebnis-Abschnitt der
// Beteiligung des Kindes (FR-014; C-004 Anzeige ganze Franken). DOM-frei
// importierbar; benötigt ein Dokument-Objekt.

import { rundeChf } from '../eingabe.js';
import { ergaenzeQuellenAusweis } from './quellen.js';
import { erstelleBegriffsLinks } from './terminologie.js';

const WEG_LABEL = {
  erbfall: 'Erbfall',
  schenkung: 'Schenkung',
  'gemischte-schenkung': 'Gemischte Schenkung',
};

function formatiereChf(wert) {
  const gerundet = rundeChf(wert);
  if (!Number.isFinite(gerundet)) return '—';
  return `${new Intl.NumberFormat('de-CH', { maximumFractionDigits: 0 }).format(gerundet)} CHF`;
}

function setzeZeile(dokument, tabelle, label, wertObjekt, textOverride, optionen = {}) {
  const zeile = dokument.createElement('tr');
  const kopf = dokument.createElement('th');
  kopf.scope = 'row';
  kopf.textContent = label;
  const zelle = dokument.createElement('td');
  zelle.textContent =
    textOverride ?? formatiereChf(wertObjekt?.wert);
  if (wertObjekt?.quelle) {
    zelle.title = wertObjekt.stand
      ? `${wertObjekt.quelle} (Stand ${wertObjekt.stand})`
      : wertObjekt.quelle;
  }
  ergaenzeQuellenAusweis(dokument, zelle, wertObjekt, optionen);
  zeile.append(kopf, zelle);
  tabelle.append(zeile);
}

/**
 * Rendert die Beteiligung des Kindes (EL-Bezüge, Nachlass, EL-Rückerstattung,
 * Pflichtteil, Sozialhilfe-Rückgriff und Hinweis-Bausteine) in den
 * Ergebnisbereich.
 */
export function rendereAbschnittBeteiligung(dokument, behaelter, ergebnis, optionen = {}) {
  if (!dokument || !behaelter || !ergebnis) return;

  let abschnitt = dokument.getElementById?.('ergebnis-beteiligung');
  if (!abschnitt) {
    abschnitt = dokument.createElement('section');
    abschnitt.id = 'ergebnis-beteiligung';
    const disclaimer = behaelter.querySelector?.('.disclaimer');
    if (disclaimer) {
      behaelter.insertBefore(abschnitt, disclaimer);
    } else {
      behaelter.append(abschnitt);
    }
  }
  abschnitt.replaceChildren();

  const titel = dokument.createElement('h3');
  titel.textContent = `Beteiligung des Kindes — ${WEG_LABEL[ergebnis.weg] ?? ergebnis.weg}`;
  abschnitt.append(titel);

  const begriffe = erstelleBegriffsLinks(dokument, [
    'Erbfall',
    'Schenkung',
    'Gemischte Schenkung',
    'Ergänzungsleistungen (EL)',
    'Rückzahlbare Vorschüsse',
    'Pfandeinbehalt',
    'Drittauszahlung',
    'EL-Rückerstattung durch Erben',
    'Pflichtteil',
    'Sozialhilfe-Rückgriff auf Erben',
    'Verwandtenunterstützung',
    'Erbvorbezug',
  ]);
  if (begriffe) abschnitt.append(begriffe);

  const vergleich = dokument.createElement('p');
  vergleich.className = 'summe-beteiligung';
  vergleich.textContent =
    `EL-Bezüge kumuliert: ${formatiereChf(ergebnis.elBezuege.wert)} · ` +
    `Nachlass: ${formatiereChf(ergebnis.nachlass.wert)} · ` +
    `EL-Rückerstattung durch Erben: ${formatiereChf(ergebnis.rueckerstattung.wert)}`;
  vergleich.title = ergebnis.elBezuege.quelle
    ? `${ergebnis.elBezuege.quelle} (Stand ${ergebnis.elBezuege.stand})`
    : '';
  abschnitt.append(vergleich);
  for (const wertObjekt of [
    ergebnis.elBezuege,
    ergebnis.nachlass,
    ergebnis.rueckerstattung,
  ]) {
    ergaenzeQuellenAusweis(dokument, abschnitt, wertObjekt, optionen);
  }

  const tabelle = dokument.createElement('table');
  tabelle.className = 'tabelle-beteiligung';

  setzeZeile(dokument, tabelle, 'Kumulierte EL-Bezüge', ergebnis.elBezuege, undefined, optionen);
  setzeZeile(
    dokument,
    tabelle,
    `EL-Bezüge der letzten ${ergebnis.rueckerstattung.jahre ?? 10} Jahre`,
    ergebnis.elLetzteJahre,
    undefined,
    optionen,
  );
  setzeZeile(dokument, tabelle, 'Nachlass', ergebnis.nachlass, undefined, optionen);
  setzeZeile(
    dokument,
    tabelle,
    'EL-Rückerstattung durch Erben',
    ergebnis.rueckerstattung,
    `${formatiereChf(ergebnis.rueckerstattung.wert)} — ${ergebnis.rueckerstattung.begruendung ?? ''}`,
    optionen,
  );
  setzeZeile(
    dokument,
    tabelle,
    'Pflichtteil (½ des gesetzlichen Erbanspruchs)',
    ergebnis.pflichtteil,
    undefined,
    optionen,
  );
  setzeZeile(
    dokument,
    tabelle,
    'Sozialhilfe-Rückgriff (auf Pflichtteil begrenzt)',
    ergebnis.sozialhilfeRueckgriff,
    `${formatiereChf(ergebnis.sozialhilfeRueckgriff.wert)}` +
      (ergebnis.sozialhilfeRueckgriff.begrenzt
        ? ` (gefordert ${formatiereChf(ergebnis.sozialhilfeRueckgriff.gefordert)}, begrenzt auf den Pflichtteil)`
        : ''),
    optionen,
  );

  abschnitt.append(tabelle);

  const begruendung = dokument.createElement('p');
  begruendung.className = 'begruendung-beteiligung';
  begruendung.textContent =
    ergebnis.rueckerstattung.begruendung ?? ergebnis.sozialhilfeRueckgriff.hinweis ?? '';
  abschnitt.append(begruendung);

  if (Array.isArray(ergebnis.hinweise) && ergebnis.hinweise.length > 0) {
    const ueberschrift = dokument.createElement('p');
    ueberschrift.textContent = 'Hinweise:';
    abschnitt.append(ueberschrift);
    const liste = dokument.createElement('ul');
    for (const hinweis of ergebnis.hinweise) {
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
