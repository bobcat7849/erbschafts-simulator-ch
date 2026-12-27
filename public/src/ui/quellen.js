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

function kinderVon(knoten) {
  return Array.from(knoten?.kinder ?? knoten?.children ?? []);
}

function tagVon(knoten) {
  return String(knoten?.tagName ?? '').toLowerCase();
}

function textVon(knoten) {
  const kinder = kinderVon(knoten);
  if (kinder.length === 0) return String(knoten?.textContent ?? '');
  return kinder.map(textVon).join(' ');
}

function findeAusweis(zelle) {
  return kinderVon(zelle).find(
    (kind) =>
      tagVon(kind) === 'details' &&
      String(kind.className ?? '').includes('quellen-ausweis'),
  );
}

function entferneAusweis(zelle, ausweis) {
  // Real-DOM: nur den Ausweis-Knoten selbst entfernen — replaceChildren
  // würde die Textknoten der Zelle (z. B. den formatierten Wert) zerstören.
  if (typeof ausweis.remove === 'function') {
    ausweis.remove();
    return;
  }
  // Fake-DOM (Tests): `kinder`-Array direkt bearbeiten.
  const kinder = zelle.kinder;
  if (Array.isArray(kinder)) {
    const index = kinder.indexOf(ausweis);
    if (index !== -1) kinder.splice(index, 1);
  }
}

/**
 * Dedupliziert die Quellen-Ausweise einer Tabelle: Stehen alle Zellen
 * einer Zeile hinter demselben Ausweis, wandert er an den Zeilenkopf;
 * andernfalls, wenn eine ganze Spalte denselben Ausweis trägt, an den
 * Spaltenkopf. Sonst bleibt der Ausweis in der Zelle (FR-017, NFR-002 —
 * die Quelle bleibt vollständig erreichbar, nur nicht N-mal).
 *
 * @param {object} dokument Dokument-Objekt
 * @param {object} tabelle Gerenderter Tabellenknoten
 */
export function dedupliziereAusweise(dokument, tabelle) {
  if (!dokument || !tabelle) return;
  const kinder = kinderVon(tabelle);
  const thead = kinder.find((k) => tagVon(k) === 'thead');
  const tbody =
    kinder.find((k) => tagVon(k) === 'tbody') ??
    (thead ? null : tabelle);
  if (!tbody) return;
  const zeilen = kinderVon(tbody).filter((z) => tagVon(z) === 'tr');
  if (zeilen.length === 0) return;

  const raster = zeilen.map((zeile) => {
    const kopf = kinderVon(zeile).find((k) => tagVon(k) === 'th');
    const tds = kinderVon(zeile).filter((k) => tagVon(k) === 'td');
    return {
      kopf,
      zellen: tds.map((td) => {
        const ausweis = findeAusweis(td);
        return { td, ausweis, schluessel: ausweis ? textVon(ausweis) : null };
      }),
    };
  });

  // Zeilen-Dedup: alle Zellen derselben Zeile tragen denselben Ausweis.
  for (const zeile of raster) {
    const ausweise = zeile.zellen.map((z) => z.ausweis);
    if (!zeile.kopf || ausweise.length === 0) continue;
    if (ausweise.every(Boolean)) {
      const schluessel = zeile.zellen[0].schluessel;
      if (schluessel && zeile.zellen.every((z) => z.schluessel === schluessel)) {
        const ausweis = ausweise[0];
        for (const zelle of zeile.zellen) entferneAusweis(zelle.td, zelle.ausweis);
        zeile.kopf.append(ausweis);
        // Markiere die Zellen als behandelt, damit die Spalten-Dedup
        // den umgezogenen Ausweis nicht erneut anfassen kann.
        for (const zelle of zeile.zellen) {
          zelle.ausweis = null;
          zelle.schluessel = null;
        }
      }
    }
  }

  // Spalten-Dedup für den Rest: eine ganze Spalte mit denselben Ausweisen
  // wandert an den Spaltenkopf (erfordert einen thead mit Spaltenköpfen).
  if (!thead) return;
  const kopfZeile = kinderVon(thead).find((z) => tagVon(z) === 'tr');
  if (!kopfZeile) return;
  const kopfZellen = kinderVon(kopfZeile).filter((k) => tagVon(k) === 'th');
  const spaltenAnzahl = Math.max(...raster.map((z) => z.zellen.length));
  // Offset zwischen Spalten-Index und thead-Position: die Körperzeilen
  // tragen vorn je einen Zeilenkopf (th), die Spaltenzahl der thead-Zeile
  // entspricht Kopfen + tds je Zeile.
  const tdsProZeile = raster[0].zellen.length;
  for (let index = 0; index < spaltenAnzahl; index += 1) {
    const zellen = raster
      .map((zeile) => zeile.zellen[index])
      .filter(Boolean);
    if (zellen.length === 0) continue;
    const ausweise = zellen.map((z) => z.ausweis);
    if (!ausweise.every(Boolean)) continue;
    const schluessel = zellen[0].schluessel;
    if (!schluessel || !zellen.every((z) => z.schluessel === schluessel)) {
      continue;
    }
    const kopfIndex = kopfZellen.length - tdsProZeile + index;
    const kopfZelle = kopfZellen[kopfIndex];
    if (!kopfZelle) continue;
    for (const zelle of zellen) entferneAusweis(zelle.td, zelle.ausweis);
    kopfZelle.append(zellen[0].ausweis);
  }
}
