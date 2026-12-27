// Statische Prüfungen der App-Hülle (Ticket #2.1, Design §7/§8).
// Orakel: Akzeptanzkriterien #1 und docs/design.md; Testdesign Stage 3 (T1.1–T1.8).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..');
const PUBLIC = path.join(ROOT, 'public');

async function dateienUnter(verzeichnis) {
  const eintraege = await readdir(verzeichnis, { withFileTypes: true });
  const dateien = [];
  for (const eintrag of eintraege) {
    const pfad = path.join(verzeichnis, eintrag.name);
    if (eintrag.isDirectory()) {
      dateien.push(...(await dateienUnter(pfad)));
    } else {
      dateien.push(pfad);
    }
  }
  return dateien;
}

const REFERENZ_MUSTER = [
  /\b(?:src|href)\s*=\s*["']([^"']+)["']/g,
  /\bfetch\(\s*["']([^"']+)["']/g,
];

async function öffentlicheReferenzen() {
  const dateien = await dateienUnter(PUBLIC);
  const referenzen = [];
  for (const datei of dateien) {
    const inhalt = await readFile(datei, 'utf8');
    for (const muster of REFERENZ_MUSTER) {
      for (const treffer of inhalt.matchAll(muster)) {
        referenzen.push({ datei, referenz: treffer[1] });
      }
    }
  }
  return referenzen;
}

// T1.1 — FR-018/NFR-007: jede referenzierte Datei existiert im Checkout.
test('T1.1: alle Referenzen in public/ lösen sich im Checkout auf', async () => {
  const referenzen = await öffentlicheReferenzen();
  assert.ok(referenzen.length > 0, 'mindestens eine Referenz in public/ erwartet');
  for (const { datei, referenz } of referenzen) {
    if (referenz.startsWith('#') || referenz.startsWith('mailto:')) continue;
    // Zentrale Portal-Ressource (same-origin /feedback.js), nicht Teil dieses Repos.
    if (referenz === '/feedback.js') continue;
    const ohneAnhang = referenz.split('#')[0].split('?')[0];
    assert.ok(ohneAnhang.length > 0, `leere Referenz in ${path.relative(ROOT, datei)}`);
    const ziel = path.resolve(path.dirname(datei), ohneAnhang);
    assert.ok(
      existsSync(ziel),
      `Referenz ${referenz} in ${path.relative(ROOT, datei)} zeigt auf fehlende Datei`,
    );
  }
});

// T1.2 — NFR-004/007 (C-006): nur relative Pfade, keine externen URLs in public/.
test('T1.2: public/ enthält nur relative Pfade und keine externen URLs', async () => {
  const referenzen = await öffentlicheReferenzen();
  for (const { datei, referenz } of referenzen) {
    // Einzige erlaubte root-absolute Referenz: zentrales Feedback-Skript des
    // Portals (same-origin, keine Drittanbieter-URL).
    if (referenz === '/feedback.js') continue;
    assert.ok(
      !/^(?:[a-z][a-z0-9+.-]*:|\/\/|\/)/i.test(referenz),
      `externe oder absolute Referenz ${referenz} in ${path.relative(ROOT, datei)}`,
    );
  }
  for (const datei of await dateienUnter(PUBLIC)) {
    const inhalt = await readFile(datei, 'utf8');
    assert.ok(
      !/https?:\/\//i.test(inhalt),
      `externe URL in ${path.relative(ROOT, datei)} (NFR-004/007)`,
    );
  }
});

// T1.3 — Test-Harness: Datei vorhanden, Glob-Form im Workflow, keine Verzeichnis-Form.
test('T1.3: Test-Harness tests/statisch.test.js ist vorhanden und wird per Glob-Form aufgerufen', async () => {
  const testdatei = path.join(ROOT, 'tests', 'statisch.test.js');
  assert.ok(existsSync(testdatei), 'tests/statisch.test.js fehlt');
  const inhalt = await readFile(testdatei, 'utf8');
  assert.match(inhalt, /node:test/);
  const workflow = await readFile(path.join(ROOT, '.github/workflows/pages.yml'), 'utf8');
  assert.match(workflow, /node --test tests\/\*\.test\.js/);
  assert.doesNotMatch(workflow, /node --test tests\/\s*(?:#.*)?$/m);
});

// T1.4 — E8/NFR-007: Workflow-Vertrag inkl. Pages-Enablement und Artefakt-Pfad public.
test('T1.4: pages.yml hat Push+Dispatch, enablement, Artefakt public, Node 24 und Test-Glob', async () => {
  const workflow = await readFile(path.join(ROOT, '.github/workflows/pages.yml'), 'utf8');
  assert.match(workflow, /^name:\s*pages\s*$/m);
  assert.match(workflow, /^\s*push:/m);
  assert.match(workflow, /branches:\s*\[main\]|-\s*main\b/);
  assert.match(workflow, /^\s*workflow_dispatch:/m);
  assert.match(workflow, /actions\/configure-pages@/);
  assert.match(workflow, /enablement:\s*true\b/);
  assert.match(workflow, /actions\/upload-pages-artifact@/);
  assert.match(workflow, /path:\s*public\b/);
  assert.match(workflow, /node-version:\s*24\b/);
  assert.match(workflow, /node --test tests\/\*\.test\.js/);
});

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

// T1.5 — NFR-003: jeder Glossarbegriff hat einen Anker in glossar.html; index.html verlinkt sie.
test('T1.5: glossar.html enthält jeden Glossarbegriff mit Anker und ist von index.html verlinkt', async () => {
  const glossarMd = await readFile(path.join(ROOT, 'docs', 'glossary.md'), 'utf8');
  const begriffe = glossarMd
    .split('\n')
    .filter((zeile) => zeile.startsWith('|'))
    .map((zeile) => zeile.split('|').map((spalte) => spalte.trim()))
    .filter((spalten) => spalten.length >= 3 && spalten[1] !== 'Begriff' && !spalten[1].startsWith('---'))
    .map((spalten) => spalten[1]);
  assert.ok(begriffe.length > 0, 'Glossarbegriffe in docs/glossary.md erwartet');

  const glossar = await readFile(path.join(PUBLIC, 'glossar.html'), 'utf8');
  for (const begriff of begriffe) {
    const anker = slug(begriff);
    assert.match(
      glossar,
      new RegExp(`id="${anker}"`),
      `Anker id="${anker}" für «${begriff}» fehlt in glossar.html`,
    );
    assert.ok(glossar.includes(begriff), `Begriff «${begriff}» fehlt in glossar.html`);
  }

  const index = await readFile(path.join(PUBLIC, 'index.html'), 'utf8');
  assert.match(index, /href="glossar\.html"/);
});

// T1.6 — FR-018/C-003: Disclaimer als eigener Baustein im Ergebnisbereich.
test('T1.6: index.html zeigt den Disclaimer-Baustein im Ergebnisbereich', async () => {
  const index = await readFile(path.join(PUBLIC, 'index.html'), 'utf8');
  assert.match(
    index,
    /<aside[^>]*class="disclaimer"[^>]*>[\s\S]*?ersetzt keine Rechts-\/Steuerberatung[\s\S]*?vereinfachte Kantonsmodelle[\s\S]*?<\/aside>/,
    'Disclaimer-Baustein mit FR-018-Formulierung fehlt',
  );
  const ergebnis = index.match(/<section[^>]*id="ergebnis"[^>]*>[\s\S]*?<\/section>/);
  assert.ok(ergebnis, 'Ergebnisbereich fehlt');
  assert.match(
    ergebnis[0],
    /<aside[^>]*class="disclaimer"[\s\S]*?<\/aside>/,
    'Disclaimer steht nicht im Ergebnisbereich',
  );
});

// T1.7 — C-005: Oberfläche Deutsch.
test('T1.7: Oberfläche ist deutsch beschriftet', async () => {
  const index = await readFile(path.join(PUBLIC, 'index.html'), 'utf8');
  assert.match(index, /<html[^>]*lang="de"/);
  assert.match(index, /<h1[^>]*>Erbschafts-Simulator Schweiz<\/h1>/);
  assert.match(index, /<a href="glossar\.html">Glossar<\/a>/);
  assert.match(index, /<h2[^>]*id="eingabe-titel"[^>]*>Eingabe<\/h2>/);
  assert.match(index, /<h2[^>]*id="ergebnis-titel"[^>]*>Ergebnis<\/h2>/);
  assert.match(index, /ersetzt keine Rechts-\/Steuerberatung/);
});

// T1.8 — main.js-Stub ist in Node importierbar (kein DOM-Zugriff auf Modulebene ohne Guard).
test('T1.8: public/src/main.js lässt sich in Node ohne DOM importieren', async () => {
  const url = pathToFileURL(path.join(PUBLIC, 'src', 'main.js')).href;
  const modul = await import(url);
  assert.equal(typeof modul.starteApp, 'function');
});

// T1.9 — Zentrales Feedback-Skript des Portals eingebunden (wie alle Portal-Seiten).
test('T1.9: index.html lädt /feedback.js genau einmal direkt vor </body>', async () => {
  const index = await readFile(path.join(PUBLIC, 'index.html'), 'utf8');
  assert.equal(
    (index.match(/\/feedback\.js/g) ?? []).length,
    1,
    'genau eine /feedback.js-Referenz erwartet',
  );
  assert.match(
    index,
    /<script src="\/feedback\.js" data-bob-page="Erbschafts-Simulator Schweiz" defer><\/script>\s*<\/body>/,
  );
});

// T1.11 — Navigation zwischen Simulator, Glossar und Quellen (Nutzerwunsch).
test('T1.11: Simulator, Glossar und Quellen sind gegenseitig über die Seitennavigation verlinkt', async () => {
  const seiten = {
    'index.html': { eigen: 'index.html', andere: ['glossar.html', 'quellen.html'] },
    'glossar.html': { eigen: 'glossar.html', andere: ['index.html', 'quellen.html'] },
    'quellen.html': { eigen: 'quellen.html', andere: ['index.html', 'glossar.html'] },
  };
  for (const [datei, { eigen, andere }] of Object.entries(seiten)) {
    const html = await readFile(path.join(PUBLIC, datei), 'utf8');
    const nav = html.match(/<nav[^>]*aria-label="Seiten"[^>]*>[\s\S]*?<\/nav>/);
    assert.ok(nav, `Navigation aria-label="Seiten" fehlt in ${datei}`);
    assert.match(
      nav[0],
      new RegExp(`<a href="${eigen.replaceAll('.', '\\.')}" aria-current="page">`),
      `aktive Seite ${eigen} fehlt in der Navigation von ${datei}`,
    );
    for (const ziel of andere) {
      assert.match(
        nav[0],
        new RegExp(`<a href="${ziel.replaceAll('.', '\\.')}">`),
        `Link auf ${ziel} fehlt in der Navigation von ${datei}`,
      );
    }
  }
});

// T1.12 — Quellen nach Referenz in Tabellenform (Nutzerwunsch): Referenz | Quelltext | Vollzug.
test('T1.12: quellen.html stellt die Quellen nach Referenz als Tabellen mit Referenz, Quelltext und Vollzug dar', async () => {
  const quellen = await readFile(path.join(PUBLIC, 'quellen.html'), 'utf8');
  const tabellen = quellen.match(/<table class="tabelle-quellen">[\s\S]*?<\/table>/g) ?? [];
  assert.ok(tabellen.length > 0, 'keine Quellen-Tabellen gefunden');
  for (const tabelle of tabellen) {
    assert.match(tabelle, /<thead>[\s\S]*?<th scope="col">Referenz<\/th>/);
    assert.match(tabelle, /<thead>[\s\S]*?<th scope="col">Quelltext<\/th>/);
    assert.match(tabelle, /<thead>[\s\S]*?<th scope="col">Vollzug<\/th>/);
    const zeilen = tabelle.split('</thead>')[1]?.match(/<tr>[\s\S]*?<\/tr>/g) ?? [];
    assert.ok(zeilen.length > 0, 'Tabelle ohne Quellen-Zeile');
    for (const zeile of zeilen) {
      assert.match(
        zeile,
        /<th scope="row">[^<]+<\/th><td>[\s\S]*?<\/td><td>[\s\S]*?<\/td>/,
        'Quellen-Zeile ohne Nummer, Quelltext oder Vollzug',
      );
    }
  }
});
