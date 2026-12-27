// public/src/ui/quellen-referenzen.js — Quelltext und Vollzug je Eintrag der
// Quellen-Seite (public/quellen.html); Grundlage für Tooltips an
// Quellenreferenzen. Bei Änderungen der Quellen-Seite mitführen (T7.10 prüft
// die Gleichheit mit quellen.html).

export const QUELLEN_REFERENZEN = {
  'BV Art. 12': {
    quelltext:
      'Recht auf Hilfe in Notlagen: Wer in Not gerät und nicht in der Lage ist, für sich selbst zu sorgen, hat Anspruch auf Hilfe und Betreuung und auf die Mittel, die für ein menschenwürdiges Dasein unerlässlich sind.',
    vollzug:
      'Finalprinzip: Die Sozialhilfe darf ausser bei Rechtsmissbrauch nicht wegen Vermögensverzicht verweigert werden (BGE 134 I 65).',
  },
  'KLV Art. 7a Abs. 3': {
    quelltext:
      'OKP-Beiträge in 12 Pflegestufen, Plateaus CHF 9.60–115.20/Tag.',
    vollzug:
      'BAG-Faktenblätter 2024; Preisüberwacher; BS-Merkblatt 2026.',
  },
  'KVG Art. 25a Abs. 5 / KLV Art. 7c': {
    quelltext:
      'Eigenanteil des Bewohners max. CHF 23.00/Tag (20 % des Höchstbeitrags).',
    vollzug:
      'Gedeckelt am Stufenmaximum; Betreuungs- und Hotellerietaxe bleiben voll zulasten des Bewohners.',
  },
  'ELG Art. 9a Abs. 1': {
    quelltext:
      'Anspruch nur bei Reinvermögen unterhalb der Schwelle (Einzelperson CHF 100 000); exakt 100 000 → kein Anspruch.',
    vollzug:
      'Schwelle wird je Jahr am Stand des Jahresanfangs geprüft (E10).',
  },
  'ELG Art. 9a Abs. 2': {
    quelltext:
      'Selbstbewohnte Liegenschaft zählt nicht zum Reinvermögen (Eigentum + Selbstbewohnung).',
    vollzug:
      'Nach lebzeitiger Übertragung ist der Elternteil nicht mehr Eigentümer; ab Heimeintritt gilt die Liegenschaft als nicht mehr bewohnt.',
  },
  'ELG Art. 10 Abs. 2': {
    quelltext:
      'Anerkannte Ausgaben: Heim-Tagestaxe, kantonal begrenzbar; persönliche Auslagen (kantonal), KVG-Prämien.',
    vollzug:
      'BE: Tagestaxe-Höchstbeträge CHF 180.55–203.55 je Stufe (Heime auf der Pflegeheimliste), übrige Heime CHF 135.–; ZH: max. CHF 268.–/Tag zzgl. Patientenbeteiligung (BSV-Mitteilungen Nr. 497, 2025).',
  },
  'ELG Art. 11 Abs. 1 lit. c': {
    quelltext:
      'Vermögensverzehr 1/15 (Altersrentner 1/10) über Freibetrag CHF 30 000; selbstbewohnte Liegenschaft nur mit dem CHF 112 500 übersteigenden Wert.',
    vollzug:
      'Hauswert bleibt stehen, verzehrt wird nur der übersteigende Teil.',
  },
  'ELG Art. 11 Abs. 2': {
    quelltext: 'Verzehr im Heim kantonal erhöhbar auf höchstens 1/5.',
    vollzug: 'Obergrenze 1/5 gilt in allen Wegen.',
  },
  'ELG Art. 12 Abs. 2': {
    quelltext: 'EL-Anmeldung innert 6 Monaten ab Heimeintritt.',
    vollzug: 'Frist-Hinweis ohne numerische Wirkung.',
  },
  'ELG Art. 16a/16b': {
    quelltext:
      'Seit 1.1.2021: EL-Rückerstattung durch Erben — letzte 10 Jahre, soweit der Nachlass CHF 40 000 übersteigt.',
    vollzug:
      'Rechnet auf bezogene Leistungen auf, nicht auf Vermögen. BGer 8C_669/2023 (BGE 151 V 264): Nachlass = Aktivvermögen abzüglich Erbschaftsschulden (bis zum Tod begründet); Erbgangsschulden (z. B. Bestattungskosten) sind nicht abziehbar.',
  },
  'ELG Art. 9a Abs. 3 / ELG Art. 11a Abs. 2 / ELV Art. 17e': {
    quelltext:
      'Schenkungs-Anrechnung: Das verschenkte Haus wird dem Reinvermögen der Schwelle angerechnet; im Schenkungsjahr und am 1. Januar des Folgejahres voll, danach jährlich um CHF 10 000 vermindert.',
    vollzug:
      'EL-Stellen prüfen Grundbuch und notariellen Übertragungsvertrag und rechnen Rettungsschenkungen konsequent an; ein vorbehaltenes Wohnrecht wird nicht angerechnet (Art. 12 ELV).',
  },
  'ELV Art. 21c / ELV Art. 22': {
    quelltext:
      'Drittauszahlung ans Heim; rückzahlbare Vorschüsse der EL-/Fürsorgestelle.',
    vollzug:
      'Generisch ohne kantonale Pfandbesonderheiten (E7: kantonale Sonderbegriffe verworfen bzw. nur generisch abgebildet).',
  },
  'ELV Art. 12': {
    quelltext:
      'Mietwert und Einkommen aus Untermiete: Für die Bemessung des Mietwerts der vom Eigentümer oder Nutzniesser bewohnten Wohnung sowie des Einkommens aus Untermiete sind die Grundsätze der direkten kantonalen Steuer im Wohnsitzkanton massgebend; fehlen solche, die der direkten Bundessteuer.',
    vollzug:
      'Solange der Elternteil selbst im Haus wohnt, wirkt das Wohnrecht als Mietwert-Einnahme; im Heim entfällt sie.',
  },
  'ELV Art. 27a': {
    quelltext:
      'Bewertung des Nachlasses: Für die Berechnung der Rückforderung rechtmässig bezogener Leistungen ist der Nachlass nach den Grundsätzen der Gesetzgebung über die direkte kantonale Steuer für die Bewertung des Vermögens im Wohnsitzkanton zu bewerten. Massgebend ist das Vermögen am Todestag (Abs. 1). Grundstücke sind zum Verkehrswert einzusetzen (Abs. 2). Die Kantone können anstelle des Verkehrswertes einheitlich den für die interkantonale Steuerausscheidung massgebenden Repartitionswert anwenden (Abs. 3).',
    vollzug:
      'BGE 151 V 264 (8C_669/2023): Massgebend ist der Netto-Nachlass am Todestag (Aktiven minus Schulden); Erbgangskosten wie Todesfall- und Bestattungskosten sind nicht abziehbar. Das verschenkte Haus ist nicht Teil des Nachlasses (ZGB Art. 560); die Schenkung wirkt nur über die Anrechnung nach Art. 11a ELG / Art. 17e ELV.',
  },
  'ZGB Art. 470/471': {
    quelltext:
      'Pflichtteil (Rev. per 1.1.2023) = Hälfte des gesetzlichen Erbanspruchs (Nachkommen, Ehegatten).',
    vollzug: 'Das Kind ist als Nachkomme pflichtteilsberechtigt.',
  },
  'ZGB Art. 626/627': {
    quelltext: 'Lebzeitige Zuwendung ans Kind = Erbvorbezug.',
    vollzug:
      'In der V1-Konstellation ohne numerische Wirkung; Hinweis mit Quelle.',
  },
  'ZGB Art. 522/527': {
    quelltext: 'Herabsetzung bei Pflichtteilsverletzung.',
    vollzug:
      'Schenkungswillen- und Beweislast-Fragen bewusst nicht abgebildet.',
  },
  'ZGB Art. 328': {
    quelltext:
      'Unterstützungspflicht der Verwandten: Wer in günstigen Verhältnissen lebt, ist verpflichtet, Verwandte in auf- und absteigender Linie zu unterstützen, die ohne diesen Beistand in Not geraten würden; die Unterhaltspflicht der Eltern und des Ehegatten bleibt vorbehalten.',
    vollzug:
      'Sozialhilfe-Rückgriff kantonal, meist auf den Pflichtteil begrenzt (SKOS). BGer 5C.186/2006 E. 3.2.3: «günstige Verhältnisse» = nach Einkommen und Vermögen ist eine wohlhabende Lebensführung möglich; der tatsächliche Lebensstil ist unerheblich (BGE 82 II 197).',
  },
  'ZGB Art. 329': {
    quelltext:
      'Umfang und Geltendmachung: Der Anspruch ist in der Reihenfolge der Erbberechtigung geltend zu machen und geht auf die Leistung, die zum Lebensunterhalt des Bedürftigen erforderlich und den Verhältnissen des Pflichtigen angemessen ist (Abs. 1); kein Anspruch bei Notlage wegen Betreuung eigener Kinder (Abs. 1bis); Herabsetzung bei Unbilligkeit (Abs. 2); Übergang auf das Gemeinwesen (Abs. 3).',
    vollzug:
      'Kein gesetzliches Maximum; Höchstgrenze ist das soziale Existenzminimum des Bedürftigen, Untergrenze das betreibungsrechtliche Existenzminimum (BGE 132 III 97). Bei Sozialhilfe tritt das Gemeinwesen in den Anspruch ein (Abs. 3); eine Schenkung an das Kind kann dessen Leistungsfähigkeit erhöhen.',
  },
  'ZGB Art. 560': {
    quelltext:
      'Mit dem Tod der Person geht ihr Vermögen als Ganzes auf die Erben über.',
    vollzug:
      'Der Nachlass umfasst Aktiven und Schulden im Todeszeitpunkt; eine zu Lebzeiten übertragene Liegenschaft gehört nicht mehr dazu (OR Art. 239).',
  },
  'ZGB Art. 776 ff.': {
    quelltext:
      'Wohnrecht: Befugnis, in einem Gebäude oder in einem Teil davon Wohnung zu nehmen; unübertragbar und unvererblich; im Übrigen gelten die Bestimmungen über die Nutzniessung.',
    vollzug:
      'Vorbehaltenes Wohnrecht bei lebzeitiger Übertragung; im EL nicht angerechnet (siehe ELG Art. 9a Abs. 3 / ELV Art. 17e; ELV Art. 12).',
  },
  'OR Art. 239': {
    quelltext:
      'Schenkung: Zuwendung unter Lebenden ohne entsprechende Gegenleistung.',
    vollzug:
      'Begriffsbestimmung; die Steuerfolgen regeln die Kantone (ESchG BE, ESchG ZH).',
  },
  'SKOS-Richtlinien D.3.1': {
    quelltext:
      'Grundsätze und Freibeträge, einschliesslich «Verzicht auf Vermögen».',
    vollzug:
      'Massgebend ist das tatsächlich verfügbare oder kurzfristig realisierbare Vermögen; ein Vermögensverzicht wird – ausser bei Rechtsmissbrauch – nicht angerechnet (BGE 134 I 65). Richtschnur, nicht Gesetz (BGer 5A_122/2012 E. 3.1); einzelne Kantone rechnen Verzichtsvermögen dennoch an, im Umfang analog Art. 17b–17e ELV (jährlich − CHF 10 000; SKOS-Grundlagenpapier 2026).',
  },
  'SKOS-Richtlinien D.4.3': {
    quelltext:
      'Praxishilfe «Berechnung der Verwandtenunterstützung» (2021): Verwandtenbeitrag = Hälfte des Überschusses zwischen anrechenbarem Einkommen (inkl. Vermögensverzehr) und dem Budget des Pflichtigen (inkl. Pauschale für gehobene Lebensführung).',
    vollzug:
      'Richtschnur, nicht Gesetz (BGer 5A_122/2012 E. 3.1); Richtwerte für günstige Verhältnisse: Einkommen ab CHF 120 000 (Alleinstehende) bzw. 180 000 (Verheiratete), je Kind + CHF 20 400 (CHF 1 700/Monat); Vermögensfreibeträge CHF 250 000/500 000, je Kind + CHF 40 000; Überschuss altersabhängig 1/60 bis 1/20 als Vermögensverzehr. Kantonal unterschiedlich (ZH Sozialhilfehandbuch 17.3, BKSE BE, SHH SO).',
  },
  'ESchG BE Art. 9': {
    quelltext: 'Nachkommen steuerfrei.',
    vollzug:
      'Steuerbar sind bernische Liegenschaften bzw. Zuwendungen von Personen mit Wohnsitz BE.',
  },
  'ESchG BE Art. 8': {
    quelltext:
      'Gemischte Schenkung: Steuerbar ist die Differenz Leistung/Gegenleistung; bejaht, wenn die Gegenleistung den amtlichen Wert nicht übersteigt.',
    vollzug:
      'TaxInfo BE «Schenkungssteuer», «Aufschub der Grundstückgewinnsteuer bei gemischten Schenkungen – Neue Praxis» (23.7.2026); Grundstückgewinnsteuer: vollständiger Aufschub bei Schenkung, Erbvorbezug und gemischter Schenkung — neue Praxis per Juni 2026 nach BGer 9C_271/2025 vom 22.12.2025 (BGE 152 II 437); der Erwerber übernimmt die latente Steuer.',
  },
  'ESchG BE Art. 15': {
    quelltext: 'Grundstücke und Wasserkräfte.',
    vollzug: 'TaxInfo BE zu Art. 8/15.',
  },
  'HG BE': {
    quelltext: 'Handänderungssteuer.',
    vollzug:
      '1.8 % (Käufer); Übertragungen an Nachkommen und Erbgang befreit; Hauptwohnsitzerleichterung: erste CHF 800 000 auf Gesuch steuerfrei.',
  },
  'ESchG ZH § 11': {
    quelltext: 'Nachkommen steuerfrei.',
    vollzug:
      'Bemessung nach Verkehrswert (per Todestag bzw. Schenkungszeitpunkt); übrige Empfänger: einfache Steuer, Faktor 1–6, Freibeträge (z. B. Eltern CHF 200 000); Gelegenheitsgeschenke bis CHF 5 000 frei (zh.ch-Seite); gemischte Schenkung: steuerbar die nicht gedeckte Differenz, Vermutung ab ca. 25 % (BGE 2C_785/2020, Zürcher Richtschnur); Grundstückgewinnsteuer: kommunal, progressiv, Besitzesdauerermässigung bis 50 % nach 20 Jahren; bei Schenkung, Erbgang und gemischter Schenkung vollständiger Aufschub (nunmehr Bundesrecht, BGer 9C_271/2025 vom 22.12.2025).',
  },
  'NotGebV ZH': {
    quelltext: 'Notariats- und Grundbuchgebühren je 1 ‰, min. CHF 100.',
    vollzug:
      'Handänderungssteuer abgeschafft per 1.1.2005 (zhlex 631.1, Volksabstimmung 30.11.2003).',
  },
  'SHG BE Art. 42': {
    quelltext:
      'Rückerstattung aus dem Nachlass: Die Erben erstatten die von der verstorbenen Person bezogene wirtschaftliche Hilfe aus dem Nachlass zurück; die persönlichen Verhältnisse der Erben und ihre Beziehung zur verstorbenen Person sind angemessen zu berücksichtigen (Abs. 2).',
    vollzug:
      'Rückerstattung aus dem Nachlass (BGer 8C_254/2011 E. 7.1); Befreiung nach Art. 40a SHG BE; Verzicht nach Art. 43 SHG BE.',
  },
  'SHG BE Art. 43': {
    quelltext:
      'Verzicht auf die Rückerstattung in Härtefällen: Auf Gesuch hin kann ganz oder teilweise auf die Rückerstattung verzichtet werden, wenn sie aufgrund der gesamten Umstände oder der finanziellen oder persönlichen Verhältnisse der betroffenen Person unbillig oder unverhältnismässig wäre.',
    vollzug:
      'Verzicht ganz oder teilweise auf Gesuch; die früheren Befreiungstatbestände (Unmündigkeit, Erstausbildung) stehen in Art. 40a Abs. 1 lit. a SHG BE.',
  },
  'SHG ZH § 28': {
    quelltext:
      'Rückerstattung aus dem Nachlass: Anspruch der Sozialbehörde gegenüber dem Nachlass; die Verhältnisse der Erben sind angemessen zu berücksichtigen (Abs. 2).',
    vollzug:
      'Leistungen der letzten 15 Jahre (§ 30 SHG ZH); SKOS-Richtlinien als Vollzugshilfe.',
  },
};

/**
 * Tooltip-Text für eine Quellenreferenz (z. B. «ELG Art. 16a/16b; ZGB Art. 470/471»):
 * je Eintrag Referenz, Quelltext und Vollzug.
 */
export function referenzTooltip(referenzen) {
  return String(referenzen ?? '')
    .split(';')
    .map((teil) => teil.trim())
    .filter((teil) => teil.length > 0)
    .map((nr) => {
      const eintrag = QUELLEN_REFERENZEN[nr];
      if (!eintrag) return nr;
      return `${nr} — Quelltext: ${eintrag.quelltext} Vollzug: ${eintrag.vollzug}`;
    })
    .join('\n\n');
}

/** Quellen-Zelle mit Tooltip (Quelltext und Vollzug je Referenz). */
export function quelleZelle(dokument, referenzen) {
  const zelle = dokument.createElement('td');
  zelle.textContent = referenzen ?? '—';
  if (referenzen && referenzen !== '—') {
    zelle.title = referenzTooltip(referenzen);
  }
  return zelle;
}
