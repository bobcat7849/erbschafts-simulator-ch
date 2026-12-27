// public/glossar.js — lädt die Kantons- und Bundesmodelle (same-origin,
// FR-017 nach Quellenverschiebung) und rendert die Sektion «Quellen und
// Stichtage» in glossar.html: je Modell Stichtag und Modellversion, je
// Parameter die deutsche Bezeichnung mit Rechtsgrundlage und Stand.

const MODELLE = [
  { titel: 'Bundesmodell', url: 'data/bund.json' },
  { titel: 'Kanton Bern', url: 'data/kantone/be.json' },
  { titel: 'Kanton Zürich', url: 'data/kantone/zh.json' },
];

// Deutsche Bezeichnungen der Parameterschlüssel; fehlende Schlüssel fallen
// auf den Rohschlüssel zurück.
const PARAMETER_LABEL = {
  okpPlateaus: 'OKP-Beitrag nach Plateaus',
  eigenanteilMaxChfTag: 'Eigenanteil-Deckel (Pflege)',
  eigenanteilAnteil: 'Eigenanteil-Anteil (Pflege)',
  anerkanntePflegekostenFaktor: 'Anerkannte-Pflegekosten-Faktor',
  elFreibetragChf: 'EL-Freibetrag (Vermögen)',
  vermoegensschwelleChf: 'Vermögensschwelle',
  vermoegensverzehrObergrenze: 'Vermögensverzehr-Obergrenze',
  vermoegensverzehrSaetze: 'Vermögensverzehr-Sätze',
  elLiegenschaftFreibetragChf: 'Liegenschafts-Freibetrag im Verzehr',
  elRueckerstattung: 'EL-Rückerstattung durch Erben',
  elHeimeintrittBewohnung: 'EL-Bewohnung ab Heimeintritt (Jahresraster)',
  elAnmeldungFrist: 'EL-Anmeldefrist',
  elVermoegenStichtag: 'EL-Vermögensstichtag',
  kvgPraemieDefault: 'KVG-Prämie (Default)',
  elTagestaxeHoechstbetrag: 'EL-Tageshöchstbetrag (Pflegekosten)',
  persoenlicheAuslagen: 'Persönliche Auslagen',
  vermoegensverzehrImHeim: 'Vermögensverzehr im Heim',
  eigenmietwertEnde: 'Eigenmietwert: Ende (Systemwechsel)',
  eigenmietwertProzentsatz: 'Eigenmietwert-Prozentsatz',
  unterhaltsVersicherungsPauschale: 'Unterhalt-/Versicherungspauschale',
  liegenschaftssteuer: 'Liegenschaftssteuer',
  vermoegenssteuerGrenzsatz: 'Vermögenssteuer-Grenzsatz',
  handaenderungssteuer: 'Handänderungssteuer',
  erbSchenkungsSteuer: 'Erb-/Schenkungssteuer',
  gebuehren: 'Notariats- und Grundbuchgebühr',
  grundstueckgewinnsteuer: 'Grundstückgewinnsteuer',
  gemischteSchenkung: 'Gemischte Schenkung (Bemessung)',
};

function parameterEintraege(modell) {
  const parameter = modell?.parameter ?? {};
  const eintraege = [];
  for (const [schluessel, wert] of Object.entries(parameter)) {
    if (!wert || typeof wert !== 'object') continue;
    if (typeof wert.quelle !== 'string' && wert.quelle === undefined) continue;
    eintraege.push({
      label: PARAMETER_LABEL[schluessel] ?? schluessel,
      quelle: typeof wert.quelle === 'string' ? wert.quelle : '',
      stand: typeof wert.stand === 'string' ? wert.stand : '',
    });
  }
  // Auch verschachtelte Blöcke (z. B. elRueckerstattung-Unterparameter).
  for (const [schluessel, wert] of Object.entries(parameter)) {
    if (!wert || typeof wert !== 'object') continue;
    for (const [unterSchluessel, unterWert] of Object.entries(wert)) {
      if (
        !unterWert ||
        typeof unterWert !== 'object' ||
        typeof unterWert.quelle !== 'string'
      ) {
        continue;
      }
      const basis = PARAMETER_LABEL[schluessel] ?? schluessel;
      eintraege.push({
        label: `${basis} — ${unterSchluessel}`,
        quelle: unterWert.quelle,
        stand: typeof unterWert.stand === 'string' ? unterWert.stand : '',
      });
    }
  }
  return eintraege;
}

function rendereModell(inhalt, modell, daten) {
  const abschnitt = document.createElement('div');
  abschnitt.className = 'quellen-modell';
  const titel = document.createElement('h3');
  titel.textContent = `${modell.titel} — Stichtag ${daten.stichtag ?? 'offen'} (Modellversion ${daten.modellVersion ?? 'offen'})`;
  abschnitt.append(titel);
  const liste = document.createElement('ul');
  for (const eintrag of parameterEintraege(daten)) {
    const punkt = document.createElement('li');
    punkt.textContent =
      `${eintrag.label}: ${eintrag.quelle}` +
      (eintrag.stand !== '' ? ` (Stand ${eintrag.stand})` : '');
    liste.append(punkt);
  }
  abschnitt.append(liste);
  inhalt.append(abschnitt);
}

async function ladeQuellen() {
  const inhalt = document.getElementById('quellen-inhalt');
  if (!inhalt) return;
  for (const modell of MODELLE) {
    try {
      const antwort = await fetch(modell.url);
      if (!antwort.ok) throw new Error(`HTTP ${antwort.status}`);
      const daten = await antwort.json();
      rendereModell(inhalt, modell, daten);
    } catch (fehler) {
      const hinweis = document.createElement('p');
      hinweis.className = 'quellen-fehler';
      hinweis.textContent = `${modell.titel}: Quelle nicht ladbar (${fehler.message}).`;
      inhalt.append(hinweis);
    }
  }
}

if (typeof document !== 'undefined' && document.getElementById) {
  ladeQuellen();
}
