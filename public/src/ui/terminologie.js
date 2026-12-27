// public/src/ui/terminologie.js — Terminologie-Registry: jeder Fachbegriff der
// Oberfläche verweist auf genau einen Anker in glossar.html (NFR-003).
// DOM-frei importierbar; die Link-Funktionen benötigen ein Dokument-Objekt.

export const GLOSSAR_SEITE = 'glossar.html';

// Die Definitionen dienen als Tooltip (title-Attribut) an den
// Glossar-Links; glossar.html / docs/glossary.md bleiben die verbindliche
// Quelle (NFR-003). Änderungen dort hier mitführen.
export const TERMINOLOGIE = Object.freeze([
  {
    begriff: 'Erbfall',
    anker: 'erbfall',
    definition:
      'Übertragung des Hauses mit dem Tod des Eigentümers, von Gesetzes wegen oder per letztwilliger Verfügung. Im Modell ergibt sich das Erbjahr (Todesjahr) aus Heimeintrittsjahr + Prognosejahre − 1 für alle Übertragungswege gleich; die Bewohner-Reihe (Heim, EL) endet im Todesjahr (E11).',
  },
  {
    begriff: 'Erb-/Schenkungssteuer',
    anker: 'erb-schenkungssteuer',
    definition:
      'Gemeinsame Position für die kantonale Steuer auf dem Erwerb von Todes wegen (Erbschaftssteuer) bzw. auf unentgeltliche Zuwendungen unter Lebenden (Schenkungssteuer); direkte Nachkommen sind in Bern und Zürich befreit.',
  },
  {
    begriff: 'Schenkung',
    anker: 'schenkung',
    definition:
      'Unentgeltliche Übertragung des Hauses zu Lebzeiten (Art. 239 OR); steuerbar am Liegenschaftsort.',
  },
  {
    begriff: 'Gemischte Schenkung',
    anker: 'gemischte-schenkung',
    varianten: ['gemischte Schenkung'],
    definition:
      'Übertragung gegen Gegenleistung, die unter dem Verkehrswert liegt; die nicht gedeckte Differenz gilt als Zuwendung (Vermutung ab ca. 25 % Differenz, BGE 2C_785/2020). Ein symbolischer Kaufpreis («1-CHF-Schenkung») gilt substanzbezogen als gemischte Schenkung und schützt nicht vor Steuer oder EL-Anrechnung.',
  },
  {
    begriff: 'Erbvorbezug',
    anker: 'erbvorbezug',
    definition:
      'Lebzeitige Zuwendung an einen künftigen gesetzlichen Erben, die im Erbfall auf dessen Erbteil angerechnet (ausgeglichen) wird (Art. 626/627 ZGB).',
  },
  {
    begriff: 'Pflichtteil',
    anker: 'pflichtteil',
    definition:
      'Nicht entziehbarer Mindesterbteil von Nachkommen und Ehegatten; seit 1.1.2023 die Hälfte des gesetzlichen Erbanspruchs (Art. 470/471 ZGB).',
  },
  {
    begriff: 'Erbschaftssteuer',
    anker: 'erbschaftssteuer',
    definition:
      'Kantionale (teils gemeindliche) Steuer auf dem Erwerb von Todes wegen; direkte Nachkommen in Bern und Zürich befreit.',
  },
  {
    begriff: 'Schenkungssteuer',
    anker: 'schenkungssteuer',
    definition:
      'Kantionale (teils gemeindliche) Steuer auf unentgeltlichen Zuwendungen unter Lebenden; meist gleicher Tarif wie bei der Erbschaftssteuer.',
  },
  {
    begriff: 'Bemessungssatz',
    anker: 'bemessungssatz',
    definition:
      'Kantonal geregelter Massstab, mit dem die steuerbare Zuwendung einer gemischten Schenkung aus der Differenz zwischen Wert und Gegenleistung ermittelt wird (BE: Differenz zum amtlichen Wert; ZH: Differenz zum Verkehrswert).',
  },
  {
    begriff: 'Steuerwert',
    anker: 'steuerwert',
    definition:
      'Von der Steuerbehörde für die Vermögenssteuer angesetzter Wert der Liegenschaft; heisst im Kanton Bern «amtlicher Wert». Bern bemisst die Erb-/Schenkungsteuer danach, Zürich nach dem Verkehrswert.',
  },
  {
    begriff: 'Verkehrswert',
    anker: 'verkehrswert',
    definition: 'Marktmässiger Wert der Liegenschaft im Zeitpunkt der Übertragung.',
  },
  {
    begriff: 'Steuerbare Zuwendung',
    anker: 'steuerbare-zuwendung',
    definition:
      'Steuerbasis der Erb-/Schenkungssteuer: beim Erbfall und bei der Schenkung der massgebende Wert der Liegenschaft (BE: amtlicher Wert; ZH: Verkehrswert), bei der gemischten Schenkung die nicht gedeckte Differenz zwischen Wert und Gegenleistung.',
  },
  {
    begriff: 'Handänderungssteuer',
    anker: 'handaenderungssteuer',
    definition:
      'Kantionale Abgabe beim Eigentumswechsel an Liegenschaften; Bern 1.8 % (Nachkommen und Erbgang befreit), Zürich keine (abgeschafft per 1.1.2005).',
  },
  {
    begriff: 'Grundstückgewinnsteuer',
    anker: 'grundstueckgewinnsteuer',
    definition:
      'Kantionale Steuer auf dem Gewinn bei entgeltlicher Veräusserung; bei Erbfall, Schenkung, Erbvorbezug und gemischter Schenkung vollständiger Aufschub (BGer 9C_271/2025); der Erwerber übernimmt die latente Steuer.',
  },
  {
    begriff: 'Grundbuchgebühr',
    anker: 'grundbuchgebuehr',
    definition:
      'Gebühr für die Grundbuch-Umschreibung bei der lebzeitigen Übertragung (ZH: 1 ‰ des Verkehrswerts, min. CHF 100); im Erbfall nicht anfallend.',
  },
  {
    begriff: 'Eigenmietwert',
    anker: 'eigenmietwert',
    definition:
      'Steuerbarer fiktiver Mietwert selbstbewohnten Wohneigentums; steuerbar bis 31.12.2028, schweizweit abgeschafft per 1.1.2029.',
  },
  {
    begriff: 'Vermögenssteuer',
    anker: 'vermoegenssteuer',
    definition:
      'Jährliche Steuer von Kanton und Gemeinde auf dem Reinvermögen; die Liegenschaft zählt mit ihrem Steuerwert.',
  },
  {
    begriff: 'Liegenschaftssteuer',
    anker: 'liegenschaftssteuer',
    definition:
      'Jährliche Objektsteuer auf dem vollen Grundstückswert ohne Schuldenabzug; Bern: fakultative Gemeindesteuer max. 1.5 ‰; Zürich: keine.',
  },
  {
    begriff: 'Ergänzungsleistungen (EL)',
    anker: 'ergaenzungsleistungen-el',
    varianten: ['Ergänzungsleistungen'],
    definition:
      'Bedarfsabhängige Leistungen von Bund und Kanton zur AHV/IV; im Heim zählen Tagestaxe, persönliche Auslagen und KVG-Prämien gegen Renten und Vermögensverzehr.',
  },
  {
    begriff: 'Pflegebeitrag nach Plateaus',
    anker: 'pflegebeitrag-nach-plateaus',
    definition:
      'OKP-Beitrag an die Pflegekosten im Heim in 12 Stufen (Plateaus zu 20 Minuten; CHF 9.60–115.20 pro Tag, Art. 7a Abs. 3 KLV), festgelegt nach Ermittlung des Pflegebedarfs; im Simulator generisch nach Bundesrecht abgebildet (E7).',
  },
  {
    begriff: 'Pflegestufe',
    anker: 'pflegestufe',
    definition: 'Stufe 1–12, abgeleitet aus dem täglich ermittelten Pflegebedarf in Minuten.',
  },
  {
    begriff: 'Persönliche Auslagen',
    anker: 'persoenliche-auslagen',
    definition:
      'Kantonaler Pauschalbetrag für persönliche Auslagen des Bewohners; im EL-Anspruch als anerkannte Ausgabe mit dem kantonalen Satz pro Monat × 12 gerechnet (Art. 10 Abs. 2 ELG, SR 831.30; Modellannahme).',
  },
  {
    begriff: 'EL-Freibetrag (Vermögen)',
    anker: 'el-freibetrag-vermoegen',
    definition:
      'Bei der Verzehr-Basis ausser Acht gelassener Betrag des flüssigen Vermögens: CHF 30 000 für Einzelpersonen, CHF 50 000 für Ehepaare (Art. 11 Abs. 1 lit. c ELG, SR 831.30); erst das übersteigende Vermögen verzehrt.',
  },
  {
    begriff: 'EL-Tageshöchstbetrag',
    anker: 'el-tageshoechstbetrag',
    definition:
      'Kantonal fester Höchstansatz je Pflegestufe für die im EL-Anspruch anerkannten Pflegekosten (BSV-Mitteilungen Nr. 497, 2025; BE Stufe 6: CHF 203.55/Tag); anerkannt wird die tatsächliche Heim-Tagestaxe, höchstens dieser Betrag (Art. 10 Abs. 2 ELG, SR 831.30).',
  },
  {
    begriff: 'KVG-Prämie',
    anker: 'kvg-praemie',
    definition:
      'Grundversicherungs-Prämie nach KVG; im Modell als anerkannte Ausgabe mit dem Bundes-Default gerechnet (bund.json kvgPraemieDefault; Modellannahme, FR-013).',
  },
  {
    begriff: 'Liegenschafts-Freibetrag im Verzehr',
    anker: 'liegenschafts-freibetrag-im-verzehr',
    definition:
      'CHF 112 500: von der selbstbewohnten Liegenschaft zählt im Vermögensverzehr nur der CHF 112 500 übersteigende Netto-Wert (Art. 11 Abs. 1 lit. c ELG, SR 831.30, Stichtag 1.1.2026).',
  },
  {
    begriff: 'Eigenanteil Pflege',
    anker: 'eigenanteil-pflege',
    definition:
      'Beteiligung des Bewohners an den Pflegekosten, bundesrechtlich gedeckelt auf max. CHF 23.00 pro Tag (20 % des höchsten OKP-Beitrags; Art. 25a Abs. 5 KVG, Art. 7c KLV); Kantone können sie ganz oder teilweise übernehmen.',
  },
  {
    begriff: 'Restfinanzierung',
    anker: 'restfinanzierung',
    definition:
      'Der nach OKP-Beitrag und Eigenanteil verbleibende Rest der anerkannten Pflegekosten, getragen von Kanton oder Gemeinde (Art. 25a Abs. 5 KVG).',
  },
  {
    begriff: 'Tagestaxe',
    anker: 'tagestaxe',
    definition:
      'Vom Heim verrechneter Tagespreis (Bestandteile: Pflegetaxe, Betreuungstaxe, Hotellerietaxe); für die EL gilt ein kantinaler Höchstbetrag (BE 180.55–203.55 je Pflegestufe; ZH 268.–).',
  },
  {
    begriff: 'Betreuungstaxe',
    anker: 'betreuungstaxe',
    definition:
      'Nicht krankenversicherungspflichtige Betreuungsleistungen des Heims, voll zulasten des Bewohners.',
  },
  {
    begriff: 'Hotellerietaxe',
    anker: 'hotellerietaxe',
    definition: 'Kosten für Wohnen und Verpflegung im Heim, voll zulasten des Bewohners.',
  },
  {
    begriff: 'Vermögensverzehr',
    anker: 'vermoegensverzehr',
    definition:
      'EL-Anrechnung von Vermögen oberhalb des Freibetrags (CHF 30 000/50 000) als Einkommen; Basis 1/15 des über CHF 30 000 übersteigenden Vermögens, für Altersrentner 1/10, im Heim kantonale Erhöhung auf max. 1/5 pro Jahr (Art. 11 Abs. 1 lit. c und Abs. 2 ELG, SR 831.30); bewohnte eigene Liegenschaft nur mit dem über CHF 112 500 übersteigenden Netto-Wert (Art. 11 Abs. 1 lit. c ELG). Nach E10 wird der Verzehr je Jahr auf dem aktuellen Vermögensstand neu berechnet und im EL-Jahr vom Vermögensstand abgebucht; ohne EL-Anspruch mindert das Selbstdefizit den Vermögensstand.',
  },
  {
    begriff: 'Vermögensschwelle',
    anker: 'vermoegensschwelle',
    definition:
      'Reinvermögen, das für einen EL-Anspruch unterhalb der Schwelle liegen muss (alleinstehend CHF 100 000/200 000; exakt CHF 100 000 → kein Anspruch, Art. 9a Abs. 1 ELG, SR 831.30); eine selbstbewohnte Liegenschaft im Eigentum des Elternteils bleibt ausser Acht, solange er sie bewohnt (Art. 9a Abs. 2 ELG). Nach E10 wird die Schwelle je Jahr am Vermögensstand des Jahresanfangs geprüft.',
  },
  {
    begriff: 'Vermögensstand',
    anker: 'vermoegensstand',
    definition:
      'Flüssiges Reinvermögen des Elternteils im Jahresraster: Stand am Jahresanfang vor Verzehr oder Selbstzahlung und Stand am Jahresende nach der Abbuchung (E10); die Liegenschaft bleibt unangetastet.',
  },
  {
    begriff: 'Selbstdefizit',
    anker: 'selbstdefizit',
    definition:
      'Jährlicher Fehlbetrag im Heim, den der Elternteil nach Abzug der Renten selbst trägt (Heimkosten sowie persönliche Auslagen und KVG-Prämie), wenn kein EL-Anspruch besteht (E10); er wird vom Vermögensstand abgebucht, höchstens bis zu dessen Nullpunkt.',
  },
  {
    begriff: 'Rückzahlbare Vorschüsse',
    anker: 'rueckzahlbare-vorschuesse',
    definition:
      'Von der EL- oder Fürsorgestelle vorfinanzierte Heim- und Lebenshaltungskosten, die aus Nachzahlungen oder aus dem Nachlass zurückzuzahlen sind (Art. 22 ELV, kantonales Sozialrecht).',
  },
  {
    begriff: 'Pfandeinbehalt',
    anker: 'pfandeinbehalt',
    definition:
      'Sicherheiten (z. B. Grundpfand, Schuldbrief, Abtretung) zugunsten der EL- oder Fürsorgestelle für rückzahlbare Vorschüsse; im Simulator generisch, ohne kantonale Besonderheiten abgebildet (E7).',
  },
  {
    begriff: 'EL-Rückerstattung durch Erben',
    anker: 'el-rueckerstattung-durch-erben',
    varianten: ['EL-Rückerstattung'],
    definition:
      'Nach dem Tod der EL-beziehenden Person schulden die Erben die EL der letzten 10 Jahre, soweit der Nachlass CHF 40 000 übersteigt (Art. 16a/16b ELG, seit 1.1.2021; bei Ehepaaren erst beim Zweitverstorbenen).',
  },
  {
    begriff: 'Sozialhilfe-Rückgriff auf Erben',
    anker: 'sozialhilfe-rueckgriff-auf-erben',
    varianten: ['Sozialhilfe-Rückgriff'],
    definition:
      'Kantionale Rückerstattung bezogener Sozialhilfe aus dem Nachlass, für Nachkommen und Ehegatten in der Praxis meist auf den Pflichtteil begrenzt (SKOS-Richtlinien, kantonal verschieden).',
  },
  {
    begriff: 'Drittauszahlung',
    anker: 'drittauszahlung',
    definition:
      'Direkte Auszahlung von EL an Krankenversicherer und Heim statt an die bezugsberechtigte Person (Art. 21c ELV, seit 1.1.2021; Reihenfolge: KVG-Prämie, persönliche Auslagen, Heim bis zur Höhe der Tagestaxe).',
  },
  {
    begriff: 'Verwandtenunterstützung',
    anker: 'verwandtenunterstuetzung',
    definition:
      'Subsidiäre zivilrechtliche Unterhaltspflicht von Verwandten in Notlagen (Art. 328 ZGB); gegenüber Heimkosten in der Praxis selten durchgesetzt, wird als Hinweis ausgewiesen.',
  },
  {
    begriff: 'Kantonsmodell',
    anker: 'kantonsmodell',
    definition:
      'Versionierter Parametersatz je Kanton (Steuersätze und Befreiungen, Bemessung der gemischten Schenkung, EL-Parameter) mit Quelle und Stichtag.',
  },
  {
    begriff: 'Notariatsgebühr',
    anker: 'notariatsgebuehr',
    definition:
      'Gebühr des Notars für die Beurkundung der lebzeitigen Übertragung (ZH: 1 ‰ des Verkehrswerts, min. CHF 100); im Erbfall nicht anfallend.',
  },
  {
    begriff: 'Prognosezeitraum',
    anker: 'prognosezeitraum',
    definition:
      'Zeitraum ab Pflegeheim-Eintritt, über den laufende Kosten, EL-Bezug und Beteiligungen summiert werden (einstellbar; E4); das Erbjahr (Todesjahr) ist das Ende des Prognosezeitraums (Heimeintrittsjahr + Prognosejahre − 1, E11).',
  },
  {
    begriff: 'Wohnrecht',
    anker: 'wohnrecht',
    definition:
      'Recht des Elternteils, nach der lebzeitigen Übertragung selbst weiter im Haus zu wohnen (Art. 776 ff. ZGB); strikt persönlich gebunden, nicht übertragbar, nicht vererbbar, erlischt mit dem Tod. In der EL-Vermögensbemessung wird es nicht angerechnet (Vollzugspraxis: unveräusserlich und nicht verwertbar; solange selbst bewohnt wirkt es als Mietwert-Einnahme, Art. 12 ELV); im Modell wirkt es auf die Zuordnung der laufenden Kosten; beim Erbfall ohne Wirkung — der Erblasser kann für sich kein Wohnrecht vorbehalten, weil er mit dem Eigentumsübergang wegfällt. Abgegrenzt vom Niessbrauch.',
  },
  {
    begriff: 'Niessbrauch',
    anker: 'niessbrauch',
    definition:
      'Umfassendes Nutzungsrecht am Haus: der Niessbraucher darf das Haus nutzen, vermieten und die Erträge ziehen (Art. 745 ff. ZGB); nicht übertragbar, erlischt mit dem Tod des Berechtigten (höchstens 100 Jahre). In der Praxis kommt er zum Zug, wenn das Elternteil die Erträge behalten will; im Modell bewusst nicht enthalten (nur das Wohnrecht ist gemodelt). Abgegrenzt vom Wohnrecht, das nur das Selbstwohnen umfasst.',
  },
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
  // Tooltip mit der Erklärung des Begriffs (NFR-003).
  if (typeof eintrag.definition === 'string' && eintrag.definition !== '') {
    link.title = eintrag.definition;
  }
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
