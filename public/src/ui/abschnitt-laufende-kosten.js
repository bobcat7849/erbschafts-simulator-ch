// public/src/ui/abschnitt-laufende-kosten.js — Ergebnis-Abschnitt der
// Laufende-Kosten-Engine (FR-011, E6, C-002, C-004). Eine gemeinsame Tabelle
// über alle drei Übertragungswege: Zeile je Jahr, Spalte je Kostenart, die
// Eigentümer-Zuordnung je Weg in einer Spalte. Anzeige rundet ganze Franken.

import { WEG_LABEL } from '../engines/prognose.js';
import { formatiereChf } from './ergebnisse.js';

const EIGENTUEMER_LABEL = {
  elternteil: 'Elternteil',
  kind: 'Kind',
};

function setzeZelle(dokument, zeile, text, provenance, optionen = {}) {
  const zelle = dokument.createElement('td');
  zelle.textContent = text;
  if (provenance?.quelle) {
    zelle.title = provenance.stand
      ? `${provenance.quelle} (Stand ${provenance.stand})`
      : provenance.quelle;
  }
  zeile.append(zelle);
}

/**
 * Gruppiert die Eigentümer-Zuordnung einer Zeile über die Wege: gleiche
 * Eigentümer zusammen, z. B. «Elternteil: Erbfall · Kind: Schenkung,
 * Gemischte Schenkung»; bei allen gleich nur der Eigentümer.
 */
export function eigentuemerJeWeg(laufendeErgebnisse, index) {
  const gruppen = new Map();
  for (const { weg, ergebnis } of laufendeErgebnisse) {
    const eigentuemer =
      EIGENTUEMER_LABEL[ergebnis.reihe[index].eigentuemer] ??
      ergebnis.reihe[index].eigentuemer;
    const label = WEG_LABEL[weg] ?? weg;
    const liste = gruppen.get(eigentuemer) ?? [];
    liste.push(label);
    gruppen.set(eigentuemer, liste);
  }
  if (gruppen.size === 1) {
    return gruppen.keys().next().value;
  }
  return [...gruppen.entries()]
    .map(([eigentuemer, wege]) => `${eigentuemer}: ${wege.join(', ')}`)
    .join(' · ');
}

/**
 * Rendert die Jahresreihe der laufenden Kosten in einer gemeinsamen Tabelle
 * über alle Wege. Die Kostenwerte je Jahr sind weg-unabhängig; je Weg
 * unterschiedlich ist nur der Eigentümer (und damit die Zuordnung).
 * @param {object} dokument Dokument-Objekt
 * @param {object} behaelter Ergebnisbereich
 * @param {Array} laufendeErgebnisse Objekte `{ weg, ergebnis }` je Weg
 */
export function rendereAbschnittLaufendeKosten(
  dokument,
  behaelter,
  laufendeErgebnisse,
  optionen = {},
) {
  if (
    !dokument ||
    !behaelter ||
    !Array.isArray(laufendeErgebnisse) ||
    laufendeErgebnisse.length === 0
  ) {
    return;
  }

  const abschnittId = 'ergebnis-laufende-kosten';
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
  titel.textContent = '4 · Laufende Kosten Liegenschaft (ab Heimeintritt)';
  abschnitt.append(titel);

  const erste = laufendeErgebnisse[0].ergebnis;
  // Datengetrieben: sind Wert und Kennzeichnung in allen Jahren gleich,
  // reicht eine Zeile — die Jahrestabelle zeigt nichts Neues. Der Eigentümer
  // (Kostenwert identisch) wird mit Wechseljahr separat ausgewiesen.
  const identischJeJahr =
    erste.reihe.length > 1 &&
    erste.reihe.every((zeile, index) => {
      if (index === 0) return true;
      const basis = erste.reihe[0];
      const komponenten = [
        zeile.liegenschaftssteuer,
        zeile.vermoegenssteuerEffekt,
        zeile.eigenmietwertEffekt,
        zeile.unterhaltsVersicherung,
        zeile.gesamt,
      ];
      const basisKomponenten = [
        basis.liegenschaftssteuer,
        basis.vermoegenssteuerEffekt,
        basis.eigenmietwertEffekt,
        basis.unterhaltsVersicherung,
        basis.gesamt,
      ];
      return (
        komponenten.every(
          (komponente, i) => komponente.wert === basisKomponenten[i].wert,
        ) &&
        (zeile.kennzeichnung?.text ?? '') === (basis.kennzeichnung?.text ?? '')
      );
    });

  if (identischJeJahr) {
    const erstes = erste.reihe[0];
    const letztes = erste.reihe.at(-1);
    const wechselIndex = erste.reihe.findIndex(
      (zeile, index) =>
        index > 0 &&
        eigentuemerJeWeg(laufendeErgebnisse, index) !==
          eigentuemerJeWeg(laufendeErgebnisse, 0),
    );
    const zeile = dokument.createElement('p');
    zeile.className = 'laufende-kosten-einzeilig';
    zeile.textContent =
      `${formatiereChf(erstes.gesamt.wert)} pro Jahr ` +
      `(Jahre ${erstes.jahr}–${letztes.jahr}) · ` +
      eigentuemerJeWeg(laufendeErgebnisse, 0) +
      (wechselIndex > -1
        ? ` · ab ${erste.reihe[wechselIndex].jahr}: ` +
          eigentuemerJeWeg(laufendeErgebnisse, wechselIndex)
        : '');
    if (erstes.gesamt?.quelle) {
      zeile.title = erstes.gesamt.stand
        ? `${erstes.gesamt.quelle} (Stand ${erstes.gesamt.stand})`
        : erstes.gesamt.quelle;
    }
    abschnitt.append(zeile);
    // Berechnung je Jahr sichtbar im Abschnitt (FR-011).
    const berechnung = dokument.createElement('p');
    berechnung.className = 'laufende-kosten-berechnung';
    berechnung.textContent =
      'Berechnung je Jahr: ' +
      [
        ['Liegenschaftssteuer', erstes.liegenschaftssteuer],
        ['Vermögenssteuer-Effekt', erstes.vermoegenssteuerEffekt],
        ['Eigenmietwert-Effekt', erstes.eigenmietwertEffekt],
        ['Unterhalt/Versicherung', erstes.unterhaltsVersicherung],
      ]
        .map(([label, komponente]) => `${label} ${formatiereChf(komponente.wert)}`)
        .join(' + ') +
      ` = ${formatiereChf(erstes.gesamt.wert)}`;
    if (erstes.gesamt?.quelle) {
      berechnung.title = erstes.gesamt.stand
        ? `${erstes.gesamt.quelle} (Stand ${erstes.gesamt.stand})`
        : erstes.gesamt.quelle;
    }
    abschnitt.append(berechnung);
  } else {
    const tabelle = dokument.createElement('table');
    tabelle.className = 'tabelle-laufende-kosten';
    const kopf = dokument.createElement('thead');
    const kopfZeile = dokument.createElement('tr');
    for (const spalte of [
      'Jahr',
      'Eigentümer je Weg',
      'Liegenschaftssteuer',
      'Vermögenssteuer-Effekt',
      'Eigenmietwert-Effekt',
      'Unterhalt/Versicherung',
      'Gesamt',
      'Hinweis',
    ]) {
      const th = dokument.createElement('th');
      th.textContent = spalte;
      kopfZeile.append(th);
    }
    kopf.append(kopfZeile);
    tabelle.append(kopf);

    const koerper = dokument.createElement('tbody');
    for (let index = 0; index < erste.reihe.length; index += 1) {
      const zeile = erste.reihe[index];
      const tr = dokument.createElement('tr');
      setzeZelle(dokument, tr, String(zeile.jahr));
      setzeZelle(dokument, tr, eigentuemerJeWeg(laufendeErgebnisse, index));
      // Die Kostenwerte sind weg-unabhängig; der Eigentümer-Zusatz der
      // Provenanz gilt je Weg und würde hier irreführen — weglassen.
      for (const komponente of [
        zeile.liegenschaftssteuer,
        zeile.vermoegenssteuerEffekt,
        zeile.eigenmietwertEffekt,
        zeile.unterhaltsVersicherung,
        zeile.gesamt,
      ]) {
        const { eigentuemer, ...provenanz } = komponente;
        setzeZelle(dokument, tr, formatiereChf(komponente.wert), provenanz, optionen);
      }
      setzeZelle(dokument, tr, zeile.kennzeichnung?.text ?? '');
      koerper.append(tr);
    }
    tabelle.append(koerper);
    abschnitt.append(tabelle);
  }

  const summen = dokument.createElement('p');
  summen.className = 'summe-laufende-kosten';
  const kumulierteBerechnung = (erste.kumuliert.gesamt?.quelle ?? '').replace(
    /^Summe der Jahreswerte:\s*/,
    '',
  );
  summen.textContent =
    'Kumuliert je Weg: ' +
    laufendeErgebnisse
      .map(({ weg, ergebnis }) => {
        const label = WEG_LABEL[weg] ?? weg;
        return (
          `${label} ` +
          `Elternteil ${formatiereChf(ergebnis.kumuliert.elternteil.wert)}` +
          `/Kind ${formatiereChf(ergebnis.kumuliert.kind.wert)}`
        );
      })
      .join(' · ') +
    ` · Gesamt ${formatiereChf(erste.kumuliert.gesamt.wert)}` +
    (kumulierteBerechnung ? ` · Berechnung: ${kumulierteBerechnung}` : '');
  abschnitt.append(summen);
}
