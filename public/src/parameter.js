// public/src/parameter.js — Einziger Eigner der geteilten Parameter- und
// Provenance-Helfer für alle Engines (FR-017, NFR-002, C-002). DOM-frei und in
// Node importierbar.

export function istZahl(wert) {
  return typeof wert === 'number' && Number.isFinite(wert);
}

export function istText(wert) {
  return typeof wert === 'string' && wert.trim().length > 0;
}

export function verlangeText(wert, bezeichnung) {
  if (!istText(wert)) {
    throw new Error(`Parameter ${bezeichnung}: quelle/stand fehlt`);
  }
  return wert;
}

export function verlangeZahl(wert, bezeichnung) {
  if (!istZahl(wert)) {
    throw new Error(`Parameter ${bezeichnung}: Zahl fehlt oder ist offen`);
  }
  return wert;
}

export function pruefeParameter(parameter, name) {
  if (!parameter || typeof parameter !== 'object') {
    throw new Error(`Parameter «${name}» fehlt`);
  }
  verlangeText(parameter.quelle, `${name}.quelle`);
  verlangeText(parameter.stand, `${name}.stand`);
  return parameter;
}

export function wertMitProvenance(wert, quelle, stand, extra = {}) {
  verlangeText(quelle, 'quelle');
  verlangeText(stand, 'stand');
  return { wert, quelle, stand, ...extra };
}

export function spaetesterStand(staende, fallback) {
  const gueltig = staende.filter((stand) => istText(stand));
  if (gueltig.length === 0) return fallback;
  return gueltig.sort().at(-1);
}
