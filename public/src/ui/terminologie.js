// public/src/ui/terminologie.js — Terminologie-Registry: jeder Fachbegriff der
// Oberfläche verweist auf genau einen Anker in glossar.html (NFR-003).
// DOM-frei importierbar; die Link-Funktionen benötigen ein Dokument-Objekt.

export const GLOSSAR_SEITE = 'glossar.html';

export const TERMINOLOGIE = Object.freeze([
  { begriff: 'Erbfall', anker: 'erbfall' },
  { begriff: 'Schenkung', anker: 'schenkung' },
  {
    begriff: 'Gemischte Schenkung',
    anker: 'gemischte-schenkung',
    varianten: ['gemischte Schenkung'],
  },
  { begriff: 'Erbvorbezug', anker: 'erbvorbezug' },
  { begriff: 'Pflichtteil', anker: 'pflichtteil' },
  { begriff: 'Erbschaftssteuer', anker: 'erbschaftssteuer' },
  { begriff: 'Schenkungssteuer', anker: 'schenkungssteuer' },
  { begriff: 'Bemessungssatz', anker: 'bemessungssatz' },
  { begriff: 'Steuerwert', anker: 'steuerwert' },
  { begriff: 'Verkehrswert', anker: 'verkehrswert' },
  { begriff: 'Handänderungssteuer', anker: 'handaenderungssteuer' },
  { begriff: 'Grundstückgewinnsteuer', anker: 'grundstueckgewinnsteuer' },
  { begriff: 'Eigenmietwert', anker: 'eigenmietwert' },
  { begriff: 'Vermögenssteuer', anker: 'vermoegenssteuer' },
  { begriff: 'Liegenschaftssteuer', anker: 'liegenschaftssteuer' },
  {
    begriff: 'Ergänzungsleistungen (EL)',
    anker: 'ergaenzungsleistungen-el',
    varianten: ['Ergänzungsleistungen'],
  },
  { begriff: 'Pflegebeitrag nach Plateaus', anker: 'pflegebeitrag-nach-plateaus' },
  { begriff: 'Pflegestufe', anker: 'pflegestufe' },
  { begriff: 'Eigenanteil Pflege', anker: 'eigenanteil-pflege' },
  { begriff: 'Restfinanzierung', anker: 'restfinanzierung' },
  { begriff: 'Tagestaxe', anker: 'tagestaxe' },
  { begriff: 'Betreuungstaxe', anker: 'betreuungstaxe' },
  { begriff: 'Hotellerietaxe', anker: 'hotellerietaxe' },
  { begriff: 'Vermögensverzehr', anker: 'vermoegensverzehr' },
  { begriff: 'Vermögensschwelle', anker: 'vermoegensschwelle' },
  { begriff: 'Rückzahlbare Vorschüsse', anker: 'rueckzahlbare-vorschuesse' },
  { begriff: 'Pfandeinbehalt', anker: 'pfandeinbehalt' },
  {
    begriff: 'EL-Rückerstattung durch Erben',
    anker: 'el-rueckerstattung-durch-erben',
    varianten: ['EL-Rückerstattung'],
  },
  {
    begriff: 'Sozialhilfe-Rückgriff auf Erben',
    anker: 'sozialhilfe-rueckgriff-auf-erben',
    varianten: ['Sozialhilfe-Rückgriff'],
  },
  { begriff: 'Drittauszahlung', anker: 'drittauszahlung' },
  { begriff: 'Verwandtenunterstützung', anker: 'verwandtenunterstuetzung' },
  { begriff: 'Kantonsmodell', anker: 'kantonsmodell' },
  { begriff: 'Prognosezeitraum', anker: 'prognosezeitraum' },
]);

export function findeTerminologieEintrag(begriff) {
  return (
    TERMINOLOGIE.find(
      (eintrag) =>
        eintrag.begriff === begriff ||
        (Array.isArray(eintrag.varianten) && eintrag.varianten.includes(begriff)),
    ) ?? null
  );
}

export function glossarAnkerUrl(begriff) {
  const eintrag = findeTerminologieEintrag(begriff);
  if (!eintrag) return null;
  return `${GLOSSAR_SEITE}#${eintrag.anker}`;
}

export function erstelleGlossarLink(dokument, begriff, text = begriff) {
  if (!dokument || typeof dokument.createElement !== 'function') return null;
  const eintrag = findeTerminologieEintrag(begriff);
  if (!eintrag) return null;
  const link = dokument.createElement('a');
  link.href = `${GLOSSAR_SEITE}#${eintrag.anker}`;
  link.className = 'glossar-link';
  link.textContent = text;
  return link;
}

function istWortzeichen(zeichen) {
  return typeof zeichen === 'string' && /[A-Za-z0-9ÄÖÜäöüß]/.test(zeichen);
}

function sammleSuchbegriffe() {
  const liste = [];
  for (const eintrag of TERMINOLOGIE) {
    const varianten = Array.isArray(eintrag.varianten)
      ? [eintrag.begriff, ...eintrag.varianten]
      : [eintrag.begriff];
    for (const text of varianten) {
      liste.push({ text, eintrag });
    }
  }
  return liste.sort((a, b) => b.text.length - a.text.length);
}

const SUCHBEGRIFFE = sammleSuchbegriffe();

/**
 * Verlinkt Fachbegriffe in einem Text auf ihre Glossar-Anker. Liefert ein
 * `<span>`-Element mit Text- und Link-Kindern; längere Begriffe haben Vorrang.
 */
export function verlinkeFachbegriffe(dokument, text) {
  if (!dokument || typeof dokument.createElement !== 'function') return null;
  const quelle = typeof text === 'string' ? text : String(text ?? '');
  const container = dokument.createElement('span');
  container.className = 'terminologie-text';
  if (quelle === '') return container;

  let position = 0;
  let puffer = '';
  const fuegePufferAn = () => {
    if (puffer !== '') {
      const span = dokument.createElement('span');
      span.textContent = puffer;
      container.append(span);
      puffer = '';
    }
  };

  while (position < quelle.length) {
    let treffer = null;
    for (const suchbegriff of SUCHBEGRIFFE) {
      const ende = position + suchbegriff.text.length;
      if (ende > quelle.length) continue;
      const abschnitt = quelle.slice(position, ende);
      if (abschnitt.toLowerCase() !== suchbegriff.text.toLowerCase()) continue;
      const davor = position > 0 ? quelle[position - 1] : '';
      const danach = ende < quelle.length ? quelle[ende] : '';
      if (istWortzeichen(davor) || istWortzeichen(danach)) continue;
      treffer = { ...suchbegriff, textImQuelltext: abschnitt };
      break;
    }
    if (treffer) {
      fuegePufferAn();
      const link = erstelleGlossarLink(
        dokument,
        treffer.eintrag.begriff,
        treffer.textImQuelltext,
      );
      container.append(link);
      position += treffer.text.length;
    } else {
      puffer += quelle[position];
      position += 1;
    }
  }
  fuegePufferAn();
  return container;
}

/**
 * Erzeugt eine Begriffszeile mit je einem Glossar-Link pro Begriff.
 */
export function erstelleBegriffsLinks(dokument, begriffe) {
  if (!dokument || typeof dokument.createElement !== 'function') return null;
  const eindeutige = [];
  const gesehen = new Set();
  for (const begriff of begriffe ?? []) {
    const eintrag = findeTerminologieEintrag(begriff);
    if (!eintrag || gesehen.has(eintrag.begriff)) continue;
    gesehen.add(eintrag.begriff);
    eindeutige.push(eintrag);
  }
  if (eindeutige.length === 0) return null;

  const absatz = dokument.createElement('p');
  absatz.className = 'glossar-begriffe';
  absatz.textContent = 'Begriffe: ';
  eindeutige.forEach((eintrag, index) => {
    if (index > 0) {
      const trenner = dokument.createElement('span');
      trenner.textContent = ' · ';
      absatz.append(trenner);
    }
    const link = erstelleGlossarLink(dokument, eintrag.begriff);
    absatz.append(link);
  });
  return absatz;
}
