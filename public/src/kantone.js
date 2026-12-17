// public/src/kantone.js — Kantonsmodelle lesen, cachen und validieren.
// DOM-frei: läuft im Browser mit fetch und in Node mit injizierbarem fetchFn.
// Einziger Eigentümer der Kantonsmodell-Validierung (Design §3).

import { istText, istZahl } from './parameter.js';

const STANDARD_BASIS = new URL('../data/', import.meta.url);
const ISO_DATUM = /^\d{4}-\d{2}-\d{2}$/;
const FAKTOR_MUSTER = /^\d+\/\d+$/;

const ERB_BEMESSUNG = new Set(['amtlicher-wert', 'verkehrswert', 'steuerwert']);
const GEMISCHTE_BEMESSUNG = new Set([
  'differenz-amtlicher-wert',
  'differenz-verkehrswert',
  'differenz-steuerwert',
  'volle-differenz',
]);
const AUFSCHUB_ARTEN = new Set(['vollstaendig', 'teilweise', 'keiner']);
const LIEGENSCHAFTSSTEUER_STATUS = new Set(['fakultativ-gemeinde', 'obligatorisch', 'keine']);
const TAGESTAXE_ARTEN = new Set(['je-pflegestufe', 'fix']);

const KANTON_PFLICHT_PARAMETER = [
  'erbSchenkungsSteuer',
  'gemischteSchenkung',
  'handaenderungssteuer',
  'grundstueckgewinnsteuer',
  'liegenschaftssteuer',
  'elTagestaxeHoechstbetrag',
  'vermoegensverzehrImHeim',
  'vermoegenssteuerGrenzsatz',
  'persoenlicheAuslagen',
];

const BUND_PFLICHT_PARAMETER = [
  'okpPlateaus',
  'eigenanteilMaxChfTag',
  'eigenanteilAnteil',
  'elFreibetragChf',
  'vermoegensschwelleChf',
  'vermoegensverzehrObergrenze',
  'elRueckerstattung',
  'eigenmietwertEnde',
  'kvgPraemieDefault',
  'eigenmietwertProzentsatz',
  'unterhaltsVersicherungsPauschale',
  'anerkanntePflegekostenFaktor',
];

function istObjekt(wert) {
  return wert !== null && typeof wert === 'object' && !Array.isArray(wert);
}

function istDatum(wert) {
  return typeof wert === 'string' && ISO_DATUM.test(wert);
}

function sammleNullFelder(wert, pfad, treffer) {
  if (wert === null) {
    treffer.push(pfad || '(Wert)');
    return;
  }
  if (Array.isArray(wert)) {
    wert.forEach((eintrag, index) => sammleNullFelder(eintrag, `${pfad}[${index}]`, treffer));
    return;
  }
  if (istObjekt(wert)) {
    for (const [schluessel, inhalt] of Object.entries(wert)) {
      if (schluessel === 'quelle' || schluessel === 'stand' || schluessel === 'offen') continue;
      sammleNullFelder(inhalt, pfad ? `${pfad}.${schluessel}` : schluessel, treffer);
    }
  }
}

function validiereParameterMetadaten(name, parameter, fehler) {
  const pfad = `parameter.${name}`;
  if (!istObjekt(parameter)) {
    fehler.push(`${pfad}: Parameter muss ein Objekt sein`);
    return false;
  }
  if ('offen' in parameter && typeof parameter.offen !== 'boolean') {
    fehler.push(`${pfad}.offen: muss boolean sein`);
  }
  const offen = parameter.offen === true;

  if (offen) {
    if (parameter.quelle !== null && !istText(parameter.quelle)) {
      fehler.push(`${pfad}.quelle: muss Text oder null sein`);
    }
    if (parameter.stand !== null && !istText(parameter.stand)) {
      fehler.push(`${pfad}.stand: muss Text oder null sein`);
    }
  } else {
    if (!istText(parameter.quelle)) {
      fehler.push(`${pfad}.quelle: fehlt oder ist leer`);
    }
    if (!istText(parameter.stand)) {
      fehler.push(`${pfad}.stand: fehlt oder ist leer`);
    }
  }

  if (parameter.annahme === true && !istText(parameter.quelle)) {
    fehler.push(`${pfad}.quelle: dokumentierte Annahme braucht eine Begründung`);
  }

  const nullFelder = [];
  for (const [schluessel, inhalt] of Object.entries(parameter)) {
    if (schluessel === 'quelle' || schluessel === 'stand' || schluessel === 'offen') continue;
    sammleNullFelder(inhalt, schluessel, nullFelder);
  }
  if (!offen && nullFelder.length > 0) {
    fehler.push(
      `${pfad}: Null-Wert(e) bei nicht-offenem Parameter (${nullFelder.join(', ')})`,
    );
  }
  return true;
}

function pruefePflichtParameter(parameter, pflichten, bereich, fehler) {
  for (const name of pflichten) {
    if (!(name in parameter)) {
      fehler.push(`${bereich}: Pflichtparameter «${name}» fehlt`);
    }
  }
}

function pruefeWerteArray(wert, erwarteteLaenge, pfad, fehler) {
  if (!Array.isArray(wert)) {
    fehler.push(`${pfad}: muss ein Array mit ${erwarteteLaenge} Werten sein`);
    return;
  }
  if (wert.length !== erwarteteLaenge) {
    fehler.push(`${pfad}: verlangt ${erwarteteLaenge} Werte, gefunden ${wert.length}`);
  }
  wert.forEach((eintrag, index) => {
    if (!istZahl(eintrag) || eintrag <= 0) {
      fehler.push(`${pfad}[${index}]: muss eine positive Zahl sein`);
    }
  });
}

function validiereKantonParameter(parameter, fehler) {
  pruefePflichtParameter(parameter, KANTON_PFLICHT_PARAMETER, 'parameter', fehler);

  const erb = parameter.erbSchenkungsSteuer;
  if (istObjekt(erb)) {
    if (typeof erb.nachkommenBefreit !== 'boolean') {
      fehler.push('parameter.erbSchenkungsSteuer.nachkommenBefreit: muss boolean sein');
    }
    if (erb.bemessung !== undefined && !ERB_BEMESSUNG.has(erb.bemessung)) {
      fehler.push(
        `parameter.erbSchenkungsSteuer.bemessung: unbekannter Wert «${erb.bemessung}»`,
      );
    }
  }

  const gemischt = parameter.gemischteSchenkung;
  if (istObjekt(gemischt)) {
    if (!GEMISCHTE_BEMESSUNG.has(gemischt.bemessung)) {
      fehler.push(
        `parameter.gemischteSchenkung.bemessung: unbekannter Wert «${gemischt.bemessung}»`,
      );
    }
    if (
      gemischt.vermutungProzent !== undefined &&
      (!istZahl(gemischt.vermutungProzent) ||
        gemischt.vermutungProzent < 0 ||
        gemischt.vermutungProzent > 100)
    ) {
      fehler.push(
        'parameter.gemischteSchenkung.vermutungProzent: muss eine Zahl von 0 bis 100 sein',
      );
    }
  }

  const handaenderung = parameter.handaenderungssteuer;
  if (istObjekt(handaenderung)) {
    if (typeof handaenderung.erhoben !== 'boolean') {
      fehler.push('parameter.handaenderungssteuer.erhoben: muss boolean sein');
    } else if (handaenderung.erhoben) {
      if (!istZahl(handaenderung.satzProzent) || handaenderung.satzProzent <= 0) {
        fehler.push(
          'parameter.handaenderungssteuer.satzProzent: muss eine positive Zahl sein',
        );
      }
      if (
        handaenderung.nachkommenBefreit !== undefined &&
        typeof handaenderung.nachkommenBefreit !== 'boolean'
      ) {
        fehler.push(
          'parameter.handaenderungssteuer.nachkommenBefreit: muss boolean sein',
        );
      }
    }
    if (
      handaenderung.gebuehrenPromille !== undefined &&
      (!istZahl(handaenderung.gebuehrenPromille) || handaenderung.gebuehrenPromille < 0)
    ) {
      fehler.push(
        'parameter.handaenderungssteuer.gebuehrenPromille: muss eine nicht-negative Zahl sein',
      );
    }
    if (
      handaenderung.gebuehrenMinimumChf !== undefined &&
      (!istZahl(handaenderung.gebuehrenMinimumChf) || handaenderung.gebuehrenMinimumChf < 0)
    ) {
      fehler.push(
        'parameter.handaenderungssteuer.gebuehrenMinimumChf: muss eine nicht-negative Zahl sein',
      );
    }
  }

  const ggst = parameter.grundstueckgewinnsteuer;
  if (istObjekt(ggst) && !AUFSCHUB_ARTEN.has(ggst.aufschub)) {
    fehler.push(
      `parameter.grundstueckgewinnsteuer.aufschub: unbekannter Wert «${ggst.aufschub}»`,
    );
  }

  const liegenschaft = parameter.liegenschaftssteuer;
  if (istObjekt(liegenschaft)) {
    if (!LIEGENSCHAFTSSTEUER_STATUS.has(liegenschaft.status)) {
      fehler.push(
        `parameter.liegenschaftssteuer.status: unbekannter Wert «${liegenschaft.status}»`,
      );
    } else if (liegenschaft.status !== 'keine') {
      if (!istZahl(liegenschaft.maxPromille) || liegenschaft.maxPromille <= 0) {
        fehler.push(
          'parameter.liegenschaftssteuer.maxPromille: muss eine positive Zahl sein',
        );
      }
    }
    if (
      liegenschaft.annahmePromille !== undefined &&
      liegenschaft.annahmePromille !== null &&
      (!istZahl(liegenschaft.annahmePromille) || liegenschaft.annahmePromille < 0)
    ) {
      fehler.push(
        'parameter.liegenschaftssteuer.annahmePromille: muss eine Zahl oder null sein',
      );
    }
  }

  const tagestaxe = parameter.elTagestaxeHoechstbetrag;
  if (istObjekt(tagestaxe)) {
    if (!TAGESTAXE_ARTEN.has(tagestaxe.art)) {
      fehler.push(
        `parameter.elTagestaxeHoechstbetrag.art: unbekannter Wert «${tagestaxe.art}»`,
      );
    } else if (tagestaxe.art === 'je-pflegestufe') {
      pruefeWerteArray(
        tagestaxe.werte,
        12,
        'parameter.elTagestaxeHoechstbetrag.werte',
        fehler,
      );
    } else if (!istZahl(tagestaxe.wert) || tagestaxe.wert <= 0) {
      fehler.push(
        'parameter.elTagestaxeHoechstbetrag.wert: muss eine positive Zahl sein',
      );
    }
  }

  const verzehr = parameter.vermoegensverzehrImHeim;
  if (istObjekt(verzehr)) {
    if (typeof verzehr.faktor !== 'string' || !FAKTOR_MUSTER.test(verzehr.faktor)) {
      fehler.push(
        'parameter.vermoegensverzehrImHeim.faktor: muss ein Bruch wie «1/5» sein',
      );
    }
  }

  const grenzsatz = parameter.vermoegenssteuerGrenzsatz;
  if (istObjekt(grenzsatz)) {
    if (grenzsatz.promille !== null) {
      if (!istZahl(grenzsatz.promille) || grenzsatz.promille <= 0) {
        fehler.push(
          'parameter.vermoegenssteuerGrenzsatz.promille: muss eine positive Zahl oder null sein',
        );
      }
    }
  }

  const auslagen = parameter.persoenlicheAuslagen;
  if (istObjekt(auslagen)) {
    if (auslagen.chfMonat !== null) {
      if (!istZahl(auslagen.chfMonat) || auslagen.chfMonat < 0) {
        fehler.push(
          'parameter.persoenlicheAuslagen.chfMonat: muss eine nicht-negative Zahl oder null sein',
        );
      }
    }
  }
}

function validiereBundParameter(parameter, fehler) {
  pruefePflichtParameter(parameter, BUND_PFLICHT_PARAMETER, 'parameter', fehler);

  const okp = parameter.okpPlateaus;
  if (istObjekt(okp)) {
    pruefeWerteArray(okp.werteChfTag, 12, 'parameter.okpPlateaus.werteChfTag', fehler);
  }

  const eigenanteil = parameter.eigenanteilMaxChfTag;
  if (istObjekt(eigenanteil)) {
    if (!istZahl(eigenanteil.chfTag) || eigenanteil.chfTag <= 0) {
      fehler.push(
        'parameter.eigenanteilMaxChfTag.chfTag: muss eine positive Zahl sein',
      );
    }
  }

  const anteil = parameter.eigenanteilAnteil;
  if (istObjekt(anteil)) {
    if (!istZahl(anteil.anteil) || anteil.anteil <= 0 || anteil.anteil > 1) {
      fehler.push(
        'parameter.eigenanteilAnteil.anteil: muss eine Zahl über 0 bis 1 sein',
      );
    }
  }

  const freibetrag = parameter.elFreibetragChf;
  if (istObjekt(freibetrag)) {
    if (!istZahl(freibetrag.chf) || freibetrag.chf <= 0) {
      fehler.push('parameter.elFreibetragChf.chf: muss eine positive Zahl sein');
    }
  }

  const schwelle = parameter.vermoegensschwelleChf;
  if (istObjekt(schwelle)) {
    if (!istZahl(schwelle.chf) || schwelle.chf <= 0) {
      fehler.push('parameter.vermoegensschwelleChf.chf: muss eine positive Zahl sein');
    }
  }

  const verzehr = parameter.vermoegensverzehrObergrenze;
  if (istObjekt(verzehr)) {
    if (typeof verzehr.faktor !== 'string' || !FAKTOR_MUSTER.test(verzehr.faktor)) {
      fehler.push(
        'parameter.vermoegensverzehrObergrenze.faktor: muss ein Bruch wie «1/5» sein',
      );
    }
  }

  const rueckerstattung = parameter.elRueckerstattung;
  if (istObjekt(rueckerstattung)) {
    if (
      !Number.isInteger(rueckerstattung.jahre) ||
      rueckerstattung.jahre <= 0
    ) {
      fehler.push(
        'parameter.elRueckerstattung.jahre: muss eine positive ganze Zahl sein',
      );
    }
    if (
      !istZahl(rueckerstattung.nachlassFreibetragChf) ||
      rueckerstattung.nachlassFreibetragChf < 0
    ) {
      fehler.push(
        'parameter.elRueckerstattung.nachlassFreibetragChf: muss eine nicht-negative Zahl sein',
      );
    }
  }

  const ende = parameter.eigenmietwertEnde;
  if (istObjekt(ende)) {
    if (!istDatum(ende.datum)) {
      fehler.push(
        'parameter.eigenmietwertEnde.datum: muss ein Datum im Format JJJJ-MM-TT sein',
      );
    }
  }

  const offeneZahlen = [
    ['kvgPraemieDefault', 'chfMonat', 0],
    ['eigenmietwertProzentsatz', 'prozent', 0],
    ['unterhaltsVersicherungsPauschale', 'chfJahr', 0],
    ['anerkanntePflegekostenFaktor', 'faktor', 0],
  ];
  for (const [paramName, feld, minimum] of offeneZahlen) {
    const param = parameter[paramName];
    if (!istObjekt(param)) continue;
    if (param[feld] === null) continue; // Null nur mit offen: true (siehe Metadaten)
    if (!istZahl(param[feld]) || param[feld] < minimum) {
      fehler.push(
        `parameter.${paramName}.${feld}: muss eine Zahl ab ${minimum} oder null (offen) sein`,
      );
    }
  }
}

function validiereKanton(dokument, fehler) {
  if (!istText(dokument.kanton)) fehler.push('kanton: fehlt oder ist leer');
  if (!istText(dokument.name)) fehler.push('name: fehlt oder ist leer');
  if (!istText(dokument.modellVersion)) {
    fehler.push('modellVersion: fehlt oder ist leer');
  }
  if (!istDatum(dokument.stichtag)) {
    fehler.push('stichtag: muss ein Datum im Format JJJJ-MM-TT sein');
  }
  if (!istObjekt(dokument.parameter)) {
    fehler.push('parameter: muss ein Objekt sein');
    return;
  }
  for (const [name, parameter] of Object.entries(dokument.parameter)) {
    validiereParameterMetadaten(name, parameter, fehler);
  }
  validiereKantonParameter(dokument.parameter, fehler);
}

function validiereBundesmodell(dokument, fehler) {
  if (!istText(dokument.modellVersion)) {
    fehler.push('modellVersion: fehlt oder ist leer');
  }
  if (!istDatum(dokument.stichtag)) {
    fehler.push('stichtag: muss ein Datum im Format JJJJ-MM-TT sein');
  }
  if (!istObjekt(dokument.parameter)) {
    fehler.push('parameter: muss ein Objekt sein');
    return;
  }
  for (const [name, parameter] of Object.entries(dokument.parameter)) {
    validiereParameterMetadaten(name, parameter, fehler);
  }
  validiereBundParameter(dokument.parameter, fehler);
}

function validiereManifest(manifest, fehler) {
  if (!istText(manifest.modellVersion)) {
    fehler.push('manifest.modellVersion: fehlt oder ist leer');
  }
  if (!Array.isArray(manifest.kantone) || manifest.kantone.length === 0) {
    fehler.push('manifest.kantone: muss ein nicht-leeres Array sein');
    return;
  }
  const gesehen = new Set();
  manifest.kantone.forEach((eintrag, index) => {
    const pfad = `manifest.kantone[${index}]`;
    if (!istObjekt(eintrag)) {
      fehler.push(`${pfad}: Eintrag muss ein Objekt sein`);
      return;
    }
    if (!istText(eintrag.kanton)) {
      fehler.push(`${pfad}.kanton: fehlt oder ist leer`);
    } else if (gesehen.has(eintrag.kanton)) {
      fehler.push(`${pfad}.kanton: «${eintrag.kanton}» ist doppelt`);
    } else {
      gesehen.add(eintrag.kanton);
    }
    if (!istText(eintrag.name)) {
      fehler.push(`${pfad}.name: fehlt oder ist leer`);
    }
    if (!istText(eintrag.datei)) {
      fehler.push(`${pfad}.datei: fehlt oder ist leer`);
    } else if (
      !eintrag.datei.endsWith('.json') ||
      eintrag.datei.startsWith('/') ||
      eintrag.datei.includes('..') ||
      /^[a-z][a-z0-9+.-]*:/i.test(eintrag.datei)
    ) {
      fehler.push(
        `${pfad}.datei: muss ein relativer JSON-Dateiname ohne Pfadwechsel sein`,
      );
    }
  });
}

/**
 * Validiert ein ausgeliefertes Modell-Dokument (Kanton, Bund oder Manifest).
 * @returns {{ gueltig: boolean, fehler: string[] }}
 */
export function validiereKantonsmodell(dokument) {
  const fehler = [];
  if (!istObjekt(dokument)) {
    return { gueltig: false, fehler: ['Dokument muss ein JSON-Objekt sein'] };
  }
  if (Array.isArray(dokument.kantone)) {
    validiereManifest(dokument, fehler);
  } else if (dokument.bereich === 'bund') {
    validiereBundesmodell(dokument, fehler);
  } else {
    validiereKanton(dokument, fehler);
  }
  return { gueltig: fehler.length === 0, fehler };
}

function pruefeOderWurf(dokument, bezeichnung) {
  const { gueltig, fehler } = validiereKantonsmodell(dokument);
  if (!gueltig) {
    throw new Error(`Ungültiges Modell ${bezeichnung}: ${fehler.join('; ')}`);
  }
  return dokument;
}

/**
 * Erzeugt einen Loader mit eigenem Cache und injizierbarem fetchFn.
 * Jede URL wird höchstens einmal geladen.
 */
export function erzeugeLoader({
  fetchFn = globalThis.fetch,
  basisUrl = STANDARD_BASIS,
} = {}) {
  if (typeof fetchFn !== 'function') {
    throw new TypeError('fetchFn muss eine Funktion sein');
  }
  const basis = basisUrl instanceof URL ? basisUrl : new URL(basisUrl, import.meta.url);
  const cache = new Map();

  async function ladeJson(relativerPfad) {
    const url = new URL(relativerPfad, basis).href;
    if (!cache.has(url)) {
      const versprechen = (async () => {
        const antwort = await fetchFn(url);
        if (!antwort || !antwort.ok) {
          const status = antwort ? antwort.status : 'keine Antwort';
          throw new Error(`Modell-Datei nicht ladbar: ${relativerPfad} (${status})`);
        }
        return antwort.json();
      })().catch((fehler) => {
        cache.delete(url);
        throw fehler;
      });
      cache.set(url, versprechen);
    }
    return cache.get(url);
  }

  async function ladeManifest() {
    const manifest = await ladeJson('kantone/index.json');
    return pruefeOderWurf(manifest, 'kantone/index.json');
  }

  async function ladeKantonDatei(dateiName) {
    const modell = await ladeJson(`kantone/${dateiName}`);
    return pruefeOderWurf(modell, `kantone/${dateiName}`);
  }

  async function ladeBund() {
    const bund = await ladeJson('bund.json');
    return pruefeOderWurf(bund, 'bund.json');
  }

  async function ladeAlle() {
    const manifest = await ladeManifest();
    const kantonModelle = {};
    for (const eintrag of manifest.kantone) {
      const modell = await ladeKantonDatei(eintrag.datei);
      if (modell.kanton !== eintrag.kanton) {
        throw new Error(
          `Manifest-Eintrag ${eintrag.kanton} verweist auf Datei mit Kanton ${modell.kanton}`,
        );
      }
      kantonModelle[modell.kanton] = { ...modell, datei: eintrag.datei };
    }
    const bund = await ladeBund();
    return { manifest, kantonModelle, bund };
  }

  return { ladeJson, ladeManifest, ladeKantonDatei, ladeBund, ladeAlle };
}

let standardLoader = null;

/**
 * Lädt alle Kantonsmodelle und Bundesparameter über den Standard-Loader.
 * Nach dem ersten Laden werden die Ergebnisse aus dem Modul-Cache geliefert.
 */
export function ladeKantonsmodelle() {
  if (!standardLoader) {
    standardLoader = erzeugeLoader();
  }
  return standardLoader.ladeAlle();
}
