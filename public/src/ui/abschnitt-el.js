// public/src/ui/abschnitt-el.js — Ergebnis-Abschnitt Ergänzungsleistungen:
// EINE Tabelle über alle Übertragungswege, Zeile je Jahr; weg-abhängige
// Kennzahlen (Vermögensstand, Vermögen, Verzehr, EL, Selbstdefizit) als
// Spalten je Weg-Gruppe, weg-gleiche Kennzahlen gemeinsam (FR-013; C-004
// Anzeige ganze Franken). DOM-frei importierbar; benötigt ein Dokument-Objekt.

import { formatiereChf } from './ergebnisse.js';
import { findeTerminologieEintrag } from './terminologie.js';
import { WEG_LABEL } from '../engines/prognose.js';
import { setzeZelle, wertZelle } from './abschnitt-pflegeheim.js';

/**
 * Rendert die EL-Jahresreihe aller Weg-Gruppen in EINER Tabelle: Zeile je
 * Jahr; weg-abhängige Kennzahlen als Spalten je Weg-Gruppe, weg-gleiche
 * Kennzahlen in einer gemeinsamen Spalte. `elGruppen` ist ein Array
 * `{ wege, el }`.
 * @param {object} dokument Dokument-Objekt
 * @param {object} behaelter Ergebnisbereich
 * @param {Array} elGruppen Weg-Gruppen mit EL-Ergebnis je Gruppe
 */
export function rendereAbschnittEl(dokument, behaelter, elGruppen, optionen = {}) {
  if (
    !dokument ||
    !behaelter ||
    !Array.isArray(elGruppen) ||
    elGruppen.length === 0
  ) {
    return;
  }

  const abschnittId = 'ergebnis-el';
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

  const gruppeLabel = (gruppe) =>
    gruppe.wege.map((weg) => WEG_LABEL[weg] ?? weg).join(', ');

  const titel = dokument.createElement('h3');
  titel.textContent =
    '6 · Ergänzungsleistungen je Jahr' +
    (optionen.pflegestufe !== undefined && optionen.pflegestufe !== null
      ? ` — Pflegestufe ${optionen.pflegestufe}`
      : '');
  abschnitt.append(titel);

  const elTabelle = dokument.createElement('table');
  elTabelle.className = 'tabelle-el';
  const kopf = dokument.createElement('thead');
  const kopfZeile = dokument.createElement('tr');
  // Tooltip je Spaltenkopf: Glossar-Definition, wo ein Begriff existiert,
  // sonst eine knappe Erklärung der Spaltenbedeutung.
  const spaltenTooltips = {
    'Jahr':
      'Kalenderjahr des Prognosezeitraums (Heimeintrittsjahr bis Erbjahr, E11).',
    'Vermögensstand (Jahresanfang/-ende)':
      findeTerminologieEintrag('Vermögensstand')?.definition,
    'Vermögen':
      'Massgebendes Vermögen der Vermögensschwelle (Art. 9a ELG): Vermögensstand, Schenkungs-Anrechnung (Art. 9a Abs. 3 i.V.m. Art. 11a Abs. 2 ELG, Art. 17e ELV), plus Liegenschaft netto nach Hypothek, solange der Elternteil Eigentümer ist; eine bewohnte Liegenschaft bleibt ganz ausser Acht, das vorbehaltene Wohnrecht wird nicht angerechnet.',
    'Tagestaxe': findeTerminologieEintrag('EL-Tageshöchstbetrag')?.definition,
    'Auslagen':
      'Persönliche Auslagen des Bewohners, kantonaler Satz pro Monat × 12 Monate (Art. 10 Abs. 2 ELG).',
    'KVG-Prämie':
      'Grundversicherungs-Prämie nach KVG, als anerkannte Ausgabe mit Bundes-Default gerechnet (Modellannahme).',
    'Ausgaben total':
      'Summe der anerkannten Ausgaben: Tagestaxe + persönliche Auslagen + KVG-Prämie (Art. 10 ELG).',
    'Renten':
      'Summe aus AHV/IV-Rente und Pensionskassenrente (FR-006, FR-013).',
    'Vermögensverzehr':
      findeTerminologieEintrag('Vermögensverzehr')?.definition,
    'EL-Anspruch':
      'EL-Anspruch des Jahres: anerkannte Ausgaben abzüglich anrechenbarer Einnahmen (Renten und Vermögensverzehr); nur mit Vermögen unter der Schwelle (Art. 9a und 10 ELG).',
    'Selbstdefizit': findeTerminologieEintrag('Selbstdefizit')?.definition,
  };

  // Weg-abhängige Kennzahlen erhalten Spalten je Weg-Gruppe, weg-gleiche
  // Kennzahlen eine gemeinsame Spalte. Die Aufteilung wird je Kennzahl aus
  // den Werten abgeleitet, nicht fest verdrahtet.
  const METRIKEN = [
    {
      spalte: 'Vermögensstand (Jahresanfang/-ende)',
      // Nutzerentscheidung: weg-abhängige Kennzahlen zeigen immer
      // Weg-Spalten, auch wenn die Werte je Gruppe identisch sind.
      wegAbhaengig: true,
      identitaet: (zeile) =>
        JSON.stringify([
          zeile.vermoegensstandAnfang?.wert,
          zeile.vermoegensstandAnfang?.quelle,
          zeile.vermoegensstandEnde?.wert,
          zeile.vermoegensstandEnde?.quelle,
        ]),
      render: (dokument2, tr, zeile) => {
        setzeZelle(
          dokument2,
          tr,
          formatiereStand(zeile),
          zeile.vermoegensstandEnde ?? zeile.vermoegensstandAnfang,
          optionen,
        );
      },
    },
    { spalte: 'Vermögen', feld: 'vermoegen', wegAbhaengig: true },
    { spalte: 'Tagestaxe', feld: 'tagestaxeJahr' },
    { spalte: 'Auslagen', feld: 'persoenlicheAuslagen' },
    { spalte: 'KVG-Prämie', feld: 'kvgPraemie' },
    { spalte: 'Ausgaben total', feld: 'ausgaben' },
    { spalte: 'Renten', feld: 'renten' },
    { spalte: 'Vermögensverzehr', feld: 'vermoegensverzehr' },
    { spalte: 'EL-Anspruch', feld: 'elAnspruch', wegAbhaengig: true },
    { spalte: 'Selbstdefizit', feld: 'selbstdefizit', wegAbhaengig: true },
  ];
  // Identität je Kennzahl: Wert UND Quelle (Rechtsgrundlage) müssen
  // übereinstimmen — sonst zeigen Weg-Spalten die falsche Rechtsgrundlage.
  const identitaetVon = (metrik, zeile) => {
    const wertObjekt = zeile[metrik.feld];
    return JSON.stringify([
      wertObjekt?.wert ?? null,
      wertObjekt?.quelle ?? null,
    ]);
  };

  // Zeilen des Zeitraums (E11: alle Gruppen teilen das Jahresraster).
  const jahre = [
    ...new Set(
      elGruppen.flatMap((gruppe) =>
        gruppe.el.reihe.map((zeile) => zeile.jahr),
      ),
    ),
  ].sort((a, b) => a - b);
  const zeileFuer = (gruppe, jahr) =>
    gruppe.el.reihe.find((r) => r.jahr === jahr) ?? null;

  for (const metrik of METRIKEN) {
    metrik.gemeinsam =
      elGruppen.length === 1 ||
      (!metrik.wegAbhaengig &&
        jahre.every((jahr) => {
        const identitaet = elGruppen.map((gruppe) => {
          const zeile = zeileFuer(gruppe, jahr);
          return zeile
            ? metrik.identitaet
              ? metrik.identitaet(zeile)
              : identitaetVon(metrik, zeile)
            : null;
        });
        return identitaet.every((wert) => wert === identitaet[0]);
      }));
  }

  // Spaltenplan: 'Jahr', dann die gemeinsamen Spalten (weg-gleiche
  // Kennzahlen), dann die Weg-Spalten je Gruppe in Gruppenreihenfolge
  // (alle Erbfall-Spalten, dann alle Schenkung-Spalten, …).
  const spaltenPlan = [{ art: 'jahr' }];
  for (const metrik of METRIKEN) {
    if (metrik.gemeinsam) {
      spaltenPlan.push({ art: 'metrik', metrik, gruppeIndex: 0 });
    }
  }
  elGruppen.forEach((gruppe, gruppeIndex) => {
    for (const metrik of METRIKEN) {
      if (!metrik.gemeinsam) {
        spaltenPlan.push({ art: 'metrik', metrik, gruppeIndex });
      }
    }
  });

  const koerper = dokument.createElement('tbody');
  const formatiereStand = (zeile) => {
    const anfang = zeile.vermoegensstandAnfang;
    const ende = zeile.vermoegensstandEnde;
    if (!anfang && !ende) return '—';
    const anfangText = anfang ? formatiereChf(anfang.wert) : '—';
    const endeText = ende ? formatiereChf(ende.wert) : '—';
    return `${anfangText} → ${endeText}`;
  };
  const zelleFuerMetrik = (dokument2, tr, zeile, metrik) => {
    if (metrik.render) {
      metrik.render(dokument2, tr, zeile);
    } else if (
      metrik.feld === 'selbstdefizit' &&
      !(zeile.selbstdefizit && Number.isFinite(zeile.selbstdefizit.wert))
    ) {
      setzeZelle(dokument2, tr, '—');
    } else {
      wertZelle(dokument2, tr, zeile[metrik.feld], formatiereChf, optionen);
    }
  };

  for (const spalte of spaltenPlan) {
    const th = dokument.createElement('th');
    if (spalte.art === 'jahr') {
      th.textContent = 'Jahr';
      const tooltip = spaltenTooltips['Jahr'];
      if (tooltip) th.title = tooltip;
    } else {
      const metrik = spalte.metrik;
      th.textContent = metrik.gemeinsam
        ? metrik.spalte
        : `${metrik.spalte} — ${gruppeLabel(elGruppen[spalte.gruppeIndex])}`;
      const tooltip = spaltenTooltips[metrik.spalte];
      if (tooltip) th.title = tooltip;
    }
    kopfZeile.append(th);
  }
  kopf.append(kopfZeile);
  elTabelle.append(kopf);

  for (const jahr of jahre) {
    const tr = dokument.createElement('tr');
    for (const spalte of spaltenPlan) {
      if (spalte.art === 'jahr') {
        setzeZelle(dokument, tr, String(jahr));
        continue;
      }
      const zeile = zeileFuer(elGruppen[spalte.gruppeIndex], jahr);
      if (zeile) {
        zelleFuerMetrik(dokument, tr, zeile, spalte.metrik);
      } else {
        setzeZelle(dokument, tr, '—');
      }
    }
    koerper.append(tr);
  }
  elTabelle.append(koerper);
  abschnitt.append(elTabelle);

  // Vermögens-Berechnung als Tabelle (Nutzerwunsch): Position × Weg-Gruppe
  // mit Spalte für Quelle/Gesetz-Referenz; Werte des ersten EL-Jahres.
  const f = formatiereChf;
  const vermoegenTabelle = dokument.createElement('table');
  vermoegenTabelle.className = 'tabelle-vermoegen';
  const vermoegenKopf = dokument.createElement('thead');
  const vermoegenKopfZeile = dokument.createElement('tr');
  const vermoegenPositionKopf = dokument.createElement('th');
  vermoegenPositionKopf.scope = 'col';
  vermoegenPositionKopf.textContent = 'Position';
  vermoegenKopfZeile.append(vermoegenPositionKopf);
  for (const gruppe of elGruppen) {
    const th = dokument.createElement('th');
    th.scope = 'col';
    th.textContent = gruppeLabel(gruppe);
    vermoegenKopfZeile.append(th);
  }
  const vermoegenQuelleKopf = dokument.createElement('th');
  vermoegenQuelleKopf.scope = 'col';
  vermoegenQuelleKopf.textContent = 'Quelle';
  vermoegenKopfZeile.append(vermoegenQuelleKopf);
  const vermoegenBerechnungKopf = dokument.createElement('th');
  vermoegenBerechnungKopf.scope = 'col';
  vermoegenBerechnungKopf.textContent = 'Berechnung';
  vermoegenKopfZeile.insertBefore(vermoegenBerechnungKopf, vermoegenQuelleKopf);
  const vermoegenPraxisKopf = dokument.createElement('th');
  vermoegenPraxisKopf.scope = 'col';
  vermoegenPraxisKopf.textContent = 'Gelebte Praxis';
  vermoegenKopfZeile.insertBefore(vermoegenPraxisKopf, vermoegenQuelleKopf);
  vermoegenKopf.append(vermoegenKopfZeile);
  vermoegenTabelle.append(vermoegenKopf);

  const ersteZeileVon = (gruppe) => gruppe.el.reihe[0];
  const beziehungsjahr = ersteZeileVon(elGruppen[0])?.jahr;
  // Zwischentitel (Nutzerwunsch) über der Vermögens-Berechnungstabelle.
  const vermoegenTitel = dokument.createElement('h4');
  vermoegenTitel.textContent = 'Vermögensberechnung bei Heimeintritt';
  abschnitt.append(vermoegenTitel);
  // Bausteine für die Spalte «Berechnung»: die konkreten Zahlen aus der
  // Schenkungs-Gruppe (Metadaten der Engine-Werte). Das vorbehaltene
  // Wohnrecht wird nicht angerechnet und erscheint nicht als Baustein.
  const schenkungsZeile = elGruppen
    .map(ersteZeileVon)
    .find((z) => z?.schenkungAnrechnung?.wert > 0);
  const anrechnungBerechnung = schenkungsZeile
    ? (() => {
        const a = schenkungsZeile.schenkungAnrechnung;
        return (
          `Verkehrswert ${f(a.verkehrswert)} − Hypothek ${f(a.hypothek)}` +
          ` − Gegenleistung ${f(a.gegenleistung)} = ${f(a.schenkungsWert)}` +
          `; im Jahr ${schenkungsZeile.jahr}: ${f(a.schenkungsWert)} − ` +
          `${a.abzuege} × 10 000 = ${f(a.wert)}`
        );
      })()
    : '—';
  const liegenschaftBerechnung = schenkungsZeile
    ? (() => {
        const meta = schenkungsZeile.schenkungAnrechnung;
        return `Verkehrswert ${f(meta.verkehrswert)} − Hypothek ${f(meta.hypothek)}`;
      })()
    : 'Verkehrswert − Hypothek';
  const vermoegenZeile = (
    label,
    wertVonGruppe,
    quelle,
    tooltip,
    berechnung = '—',
    praxis = '—',
  ) => {
    const zeile = dokument.createElement('tr');
    const kopf = dokument.createElement('th');
    kopf.scope = 'row';
    kopf.textContent = label;
    if (tooltip) kopf.title = tooltip;
    zeile.append(kopf);
    for (const gruppe of elGruppen) {
      const zelle = dokument.createElement('td');
      zelle.textContent = wertVonGruppe(gruppe);
      zeile.append(zelle);
    }
    const berechnungZelle = dokument.createElement('td');
    berechnungZelle.textContent = berechnung;
    zeile.append(berechnungZelle);
    const praxisZelle = dokument.createElement('td');
    praxisZelle.textContent = praxis;
    zeile.append(praxisZelle);
    const quelleZelle = dokument.createElement('td');
    quelleZelle.textContent = quelle;
    zeile.append(quelleZelle);
    vermoegenTabelle.append(zeile);
  };

  vermoegenZeile(
    'Flüssiges Vermögen am Jahresanfang',
    (gruppe) => {
      const erste = ersteZeileVon(gruppe);
      const letzte = gruppe.el.reihe.at(-1);
      if (!erste?.vermoegensstandAnfang) return '—';
      return `${f(erste.vermoegensstandAnfang.wert)} → ${f(letzte?.vermoegensstandEnde?.wert)}`;
    },
    'Eingabe: übriges Reinvermögen; E10 (Jahresraster)',
    'Was vom eingetragenen Vermögen übrig ist — nach den bisherigen Selbstzahlungen der Heimkosten (E10); hier Jahresanfang des Heimeintrittsjahres → Ende des letzten Heimjahres (vor dem Todesjahr). Das Selbstdefizit frisst jährlich daran.',
    'übriges Reinvermögen − bisherige Selbstzahlungen der Heimkosten',
    'Die EL-Stellen zählen die ausgewiesenen Konten am ersten Tag des Bezugsmonats (Art. 2 Abs. 2 ELV).',
  );
  vermoegenZeile(
    'Selbstdefizit je Jahr (frisst am Vermögen)',
    (gruppe) => {
      const wert = ersteZeileVon(gruppe)?.selbstdefizit?.wert;
      return Number.isFinite(wert) ? f(wert) : '—';
    },
    'Heimkosten + persönliche Auslagen + KVG-Prämie − Renten (E10/D3)',
    'Ohne EL-Anspruch zahlt der Elternteil die Heimkosten selbst; der Betrag wird jährlich vom flüssigen Vermögen abgebucht (Floor 0, D4).',
    'Heimkosten + persönliche Auslagen + KVG-Prämie − Renten',
    'Ohne EL bezahlt der Bewohner selbst; die EL-Stellen sehen die Abbuchung im Vermögensverlauf.',
  );
  vermoegenZeile(
    'Schenkungs-Anrechnung',
    (gruppe) => {
      const zeile = ersteZeileVon(gruppe);
      return zeile?.schenkungAnrechnung?.wert > 0
        ? f(zeile.schenkungAnrechnung.wert)
        : '—';
    },
    'Art. 9a Abs. 3 i.V.m. Art. 11a Abs. 2 ELG; Abbau je 10 000: Art. 17e ELV',
    'Das verschenkte Haus wird so gerechnet, als hätte der Elternteil es noch: ' +
      'Basis = Haus netto (Verkehrswert − Hypothek) − Gegenleistung; im ' +
      'Schenkungsjahr und im Folgejahr voll, danach je Jahr 10 000 weniger ' +
      '(Art. 17e ELV).',
    anrechnungBerechnung,
    'EL-Stellen prüfen Grundbuch und notariellen Übertragungsvertrag und ' +
      'rechnen Rettungsschenkungen konsequent an. Das vorbehaltene Wohnrecht ' +
      'wird dagegen nicht angerechnet: unveräusserlich und nicht verwertbar; ' +
      'solange der Elternteil selbst wohnt, wirkt es als Mietwert-Einnahme ' +
      '(Art. 12 ELV), im Heim entfällt das.',
  );
  vermoegenZeile(
    'Liegenschaft netto',
    (gruppe) => {
      const zeile = ersteZeileVon(gruppe);
      if (!zeile?.hausImVermoegen) return '—';
      const hausAnteil = Math.max(
        0,
        zeile.vermoegen.wert -
          (zeile.vermoegensstandAnfang?.wert ?? 0) -
          (zeile.schenkungAnrechnung?.wert ?? 0),
      );
      return f(hausAnteil);
    },
    'Art. 9a Abs. 2 ELG (SR 831.30)',
    'Nur solange der Elternteil Eigentümer ist und nicht mehr selbst wohnt: ' +
      'Verkehrswert − Hypothek.',
    liegenschaftBerechnung,
    'Unbewohntes Wohneigentum: der Verkehrswert (Schätzung oder Steuerwert-Verhältnisse) ' +
      'wird angesetzt, die Hypothek abgezogen; im Vermögensverzehr erst über 112 500 ' +
      '(Art. 11 Abs. 1 lit. c ELG).',
  );
  vermoegenZeile(
    'Vermögen (Summe)',
    (gruppe) => {
      const erste = ersteZeileVon(gruppe);
      const letzte = gruppe.el.reihe.at(-1);
      if (!erste?.vermoegen) return '—';
      // Ende: Vermögen des letzten Heimjahres mit dem Stand des Jahresendes.
      const ende =
        (letzte?.vermoegen?.wert ?? 0) -
        (letzte?.vermoegensstandAnfang?.wert ?? 0) +
        (letzte?.vermoegensstandEnde?.wert ?? 0);
      return `${f(erste.vermoegen.wert)} → ${f(ende)}`;
    },
    'Art. 9a Abs. 1 ELG',
    'Summe der Positionen; sie sinkt, weil das Selbstdefizit jährlich am flüssigen Vermögen frisst — hier bei Heimeintritt → Ende des letzten Heimjahres.',
  );
  vermoegenZeile(
    'Vermögensschwelle',
    (gruppe) => f(ersteZeileVon(gruppe)?.vermoegensschwelle?.wert),
    (ersteZeileVon(elGruppen[0])?.vermoegensschwelle?.quelle) ??
      'Art. 9a Abs. 1 ELG',
  );
  abschnitt.append(vermoegenTabelle);
  // Kumuliert-Zeile und Hinweise bewusst nicht gerendert (Nutzerentscheidung);
  // die Engine-Felder bleiben erhalten.
}
