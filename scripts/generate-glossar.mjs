// scripts/generate-glossar.mjs — erzeugt public/glossar.html und
// public/src/ui/glossar-daten.js aus docs/glossary.md (Single Source of
// Truth). Mit --check wird nur geprüft, ob die Ziele aktuell sind.

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const QUELLE = path.join(ROOT, 'docs', 'glossary.md');
const ZIEL_HTML = path.join(ROOT, 'public', 'glossar.html');
const ZIEL_DATEN = path.join(ROOT, 'public', 'src', 'ui', 'glossar-daten.js');

function slug(begriff) {
  return begriff
    .toLowerCase()
    .replaceAll('ä', 'ae')
    .replaceAll('ö', 'oe')
    .replaceAll('ü', 'ue')
    .replaceAll('ß', 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function escapeHtml(text) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function jsString(text) {
  return `'${text
    .replaceAll('\\', '\\\\')
    .replaceAll("'", "\\'")
    .replaceAll('\n', '\\n')}'`;
}

function parseGlossar(markdown) {
  const eintraege = [];
  const anker = new Set();
  for (const zeile of markdown.split(/\r?\n/)) {
    if (!zeile.startsWith('|')) continue;
    const spalten = zeile.split('|').map((spalte) => spalte.trim());
    if (spalten.length < 6) continue;
    if (spalten[1] === 'Begriff' || spalten[1].startsWith('---')) continue;
    const begriff = spalten[1];
    const definition = spalten[2];
    const varianten = spalten[4]
      .split(',')
      .map((variante) => variante.trim())
      .filter(Boolean);
    const ankerId = slug(begriff);
    if (anker.has(ankerId)) {
      throw new Error(`Doppelter Glossar-Anker «${ankerId}» (${begriff})`);
    }
    anker.add(ankerId);
    eintraege.push({
      begriff,
      anker: ankerId,
      ...(varianten.length > 0 ? { varianten } : {}),
      definition,
    });
  }
  if (eintraege.length === 0) {
    throw new Error('Keine Glossareinträge in docs/glossary.md gefunden');
  }
  return eintraege;
}

function erzeugeHtml(eintraege) {
  const artikel = eintraege
    .map(
      (eintrag) =>
        `    <article class="glossar-eintrag" id="${eintrag.anker}">\n` +
        `      <h2>${escapeHtml(eintrag.begriff)}</h2>\n` +
        `      <p>${escapeHtml(eintrag.definition)}</p>\n` +
        '    </article>',
    )
    .join('\n');
  return `<!doctype html>
<!-- GENERATED aus docs/glossary.md — nicht von Hand bearbeiten. -->
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Glossar — Erbschafts-Simulator Schweiz</title>
  <link rel="stylesheet" href="anwendung.css">
</head>
<body>
  <header class="kopf">
    <h1>Glossar</h1>
    <nav aria-label="Seiten">
      <a href="index.html">Simulator</a> · <a href="glossar.html" aria-current="page">Glossar</a> · <a href="quellen.html">Quellen</a>
    </nav>
  </header>
  <main>
${artikel}
  </main>
  <script src="/feedback.js" data-bob-page="Erbschafts-Simulator Schweiz" defer></script>
</body>
</html>
`;
}

function erzeugeDaten(eintraege) {
  const bloecke = eintraege
    .map((eintrag) => {
      const zeilen = [
        '  {',
        `    begriff: ${jsString(eintrag.begriff)},`,
        `    anker: ${jsString(eintrag.anker)},`,
      ];
      if (eintrag.varianten) {
        const varianten = eintrag.varianten.map(jsString).join(', ');
        zeilen.push(`    varianten: [${varianten}],`);
      }
      zeilen.push(`    definition: ${jsString(eintrag.definition)},`, '  },');
      return zeilen.join('\n');
    })
    .join('\n');
  return `// GENERATED aus docs/glossary.md — nicht von Hand bearbeiten.
export const GLOSSAR_DATEN = Object.freeze([
${bloecke}
]);
`;
}

const markdown = await readFile(QUELLE, 'utf8');
const eintraege = parseGlossar(markdown);
const ausgaben = [
  { pfad: ZIEL_HTML, inhalt: erzeugeHtml(eintraege) },
  { pfad: ZIEL_DATEN, inhalt: erzeugeDaten(eintraege) },
];
const pruefen = process.argv.includes('--check');
let veraltet = false;

for (const { pfad, inhalt } of ausgaben) {
  if (pruefen) {
    let vorhanden = null;
    try {
      vorhanden = await readFile(pfad, 'utf8');
    } catch {
      vorhanden = null;
    }
    if (vorhanden !== inhalt) {
      veraltet = true;
      console.error(
        `Glossar veraltet: ${path.relative(ROOT, pfad)} — ` +
          'node scripts/generate-glossar.mjs ausführen',
      );
    }
  } else {
    await writeFile(pfad, inhalt, 'utf8');
  }
}

if (pruefen && veraltet) {
  process.exitCode = 1;
}
