// public/src/ui/quellen.js — Provenance-Rendering je Ergebniswert
// (FR-017, NFR-002, C-002). DOM-frei importierbar; die DOM-Funktionen
// benötigen ein Dokument-Objekt.

const AUSGENOMMENE_PARAMETER_FELDER = new Set([
  'wert',
  'quelle',
  'stand',
  'stichtag',
  'parameter',
  'begruendung',
  'grund',
  'hinweis',
  'text',
  'ausweis',
]);

function textOderLeer(wert) {
  return typeof wert === 'string' ? wert.trim() : '';
}

/**
 * Leitet die verwendeten Parameter aus der Provenance-Struktur ab. Explizite
 * Angaben (`optionen.parameter` oder `provenance.parameter`) haben Vorrang.
 */
export function leiteParameterText(provenance, optionen = {}) {
  if (
    typeof optionen.parameter === 'string' &&
    optionen.parameter.trim() !== ''
  ) {
    return optionen.parameter.trim();
  }
  if (
    provenance &&
    typeof provenance.parameter === 'string' &&
    provenance.parameter.trim() !== ''
  ) {
    return provenance.parameter.trim();
  }
  const teile = [];
  if (provenance && typeof provenance === 'object') {
    for (const [schluessel, wert] of Object.entries(provenance)) {
      if (AUSGENOMMENE_PARAMETER_FELDER.has(schluessel)) continue;
      if (wert === null || wert === undefined) continue;
      if (
        typeof wert === 'string' ||
        typeof wert === 'number' ||
        typeof wert === 'boolean'
      ) {
        const text = String(wert).trim();
        if (text !== '') teile.push(`${schluessel}: ${text}`);
      }
    }
  }
  return teile.length > 0 ? teile.join(' · ') : 'gemäss Rechtsgrundlage';
}

/**
 * Zerlegt ein Provenance-Objekt in die drei Ausweis-Komponenten
 * Rechtsgrundlage, verwendete Parameter und Stichtag.
 */
export function beschreibeQuellenAusweis(provenance, optionen = {}) {
  if (!provenance || typeof provenance !== 'object') return null;
  const quelle = textOderLeer(provenance.quelle);
  const stand = textOderLeer(provenance.stand);
  if (quelle === '' && stand === '') return null;
  return {
    quelle,
    stand,
    parameter: leiteParameterText(provenance, optionen),
    stichtag: textOderLeer(optionen.stichtag ?? provenance.stichtag),
  };
}

/**
 * Formatiert den Quellen-Ausweis als Text (Rechtsgrundlage, verwendete
 * Parameter, Stichtag; optional Kantonsmodell-Stichtag nach C-002).
 */
export function formatiereQuellenAusweis(provenance, optionen = {}) {
  const daten = beschreibeQuellenAusweis(provenance, optionen);
  if (!daten) return '';
  const teile = [];
  if (daten.quelle !== '') teile.push(`Rechtsgrundlage: ${daten.quelle}`);
  teile.push(`Verwendete Parameter: ${daten.parameter}`);
  if (daten.stand !== '') teile.push(`Stichtag: ${daten.stand}`);
  if (daten.stichtag !== '') {
    teile.push(`Kantonsmodell-Stichtag: ${daten.stichtag}`);
  }
  return teile.join(' · ');
}

/**
 * Erzeugt ein aufklappbares Quellen-Element (`<details>`) für einen Wert.
 */
export function erstelleQuellenAusweis(dokument, provenance, optionen = {}) {
  if (!dokument || typeof dokument.createElement !== 'function') return null;
  const daten = beschreibeQuellenAusweis(provenance, optionen);
  if (!daten) return null;

  const details = dokument.createElement('details');
  details.className = 'quellen-ausweis';
  const summary = dokument.createElement('summary');
  summary.textContent = 'Quelle und Stichtag';
  details.append(summary);

  const zeilen = [];
  if (daten.quelle !== '') zeilen.push(`Rechtsgrundlage: ${daten.quelle}`);
  zeilen.push(`Verwendete Parameter: ${daten.parameter}`);
  if (daten.stand !== '') zeilen.push(`Stichtag: ${daten.stand}`);
  if (daten.stichtag !== '') {
    zeilen.push(`Kantonsmodell-Stichtag: ${daten.stichtag}`);
  }
  for (const zeile of zeilen) {
    const absatz = dokument.createElement('p');
    absatz.textContent = zeile;
    details.append(absatz);
  }
  return details;
}

/**
 * Hängt den Quellen-Ausweis an einen bestehenden Knoten (z. B. eine
 * Tabellenzelle) an.
 */
export function ergaenzeQuellenAusweis(
  dokument,
  behaelter,
  provenance,
  optionen = {},
) {
  if (
    !dokument ||
    !behaelter ||
    typeof behaelter.append !== 'function'
  ) {
    return null;
  }
  const ausweis = erstelleQuellenAusweis(dokument, provenance, optionen);
  if (!ausweis) return null;
  behaelter.append(ausweis);
  return ausweis;
}
