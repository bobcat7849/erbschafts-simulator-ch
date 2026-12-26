# Glossar — Erbschafts-Simulator CH

Die Begriffe hier sind die verbindlichen Namen; die in der Spalte «Vermeiden» aufgeführten Wörter dürfen in Anforderungen, Anwendung und Dokumentation für dieses Konzept nicht verwendet werden. Stand: 17. Dezember 2026 (Stage 1; E7 und E9 umgesetzt).

| Begriff | Definition | Vermeiden |
|---------|------------|-----------|
| Bemessungssatz | Kantonal geregelter Massstab, mit dem die steuerbare Zuwendung einer gemischten Schenkung aus der Differenz zwischen Wert und Gegenleistung ermittelt wird (BE: Differenz zum amtlichen Wert; ZH: Differenz zum Verkehrswert). | |
| Betreuungstaxe | Nicht krankenversicherungspflichtige Betreuungsleistungen des Heims, voll zulasten des Bewohners. | |
| Drittauszahlung | Direkte Auszahlung von EL an Krankenversicherer und Heim statt an die bezugsberechtigte Person (Art. 21c ELV, seit 1.1.2021; Reihenfolge: KVG-Prämie, persönliche Auslagen, Heim bis zur Höhe der Tagestaxe). | Betragsgutschrift, Direktzahlung |
| E9 (EL: selbstbewohntes Haus) | Entscheid E9 (17.12.2026): Die selbstbewohnte Liegenschaft im Eigentum des Elternteils zählt nicht zum Reinvermögen der Vermögensschwelle (Art. 9a Abs. 2 ELG) und im Vermögensverzehr nur mit dem CHF 112 500 übersteigenden Netto-Wert (Art. 11 Abs. 1 lit. c ELG); SR 831.30, Stichtag 1.1.2026 (Konsolidierung Fedlex eli/cc/2007/804/20260101). | |
| Eigenanteil Pflege | Beteiligung des Bewohners an den Pflegekosten, bundesrechtlich gedeckelt auf max. CHF 23.00 pro Tag (20 % des höchsten OKP-Beitrags; Art. 25a Abs. 5 KVG, Art. 7c KLV); Kantone können sie ganz oder teilweise übernehmen. | |
| Eigenmietwert | Steuerbarer fiktiver Mietwert selbstbewohnten Wohneigentums; steuerbar bis 31.12.2028, schweizweit abgeschafft per 1.1.2029. | |
| EL-Rückerstattung durch Erben | Nach dem Tod der EL-beziehenden Person schulden die Erben die EL der letzten 10 Jahre, soweit der Nachlass CHF 40 000 übersteigt (Art. 16a/16b ELG, seit 1.1.2021; bei Ehepaaren erst beim Zweitverstorbenen). | |
| Erbfall | Übertragung des Hauses mit dem Tod des Eigentümers, von Gesetzes wegen oder per letztwilliger Verfügung. | |
| Erb-/Schenkungssteuer | Gemeinsame Position für die kantonale Steuer auf dem Erwerb von Todes wegen (Erbschaftssteuer) bzw. auf unentgeltliche Zuwendungen unter Lebenden (Schenkungssteuer); direkte Nachkommen sind in Bern und Zürich befreit. | |
| Erbschaftssteuer | Kantionale (teils gemeindliche) Steuer auf dem Erwerb von Todes wegen; direkte Nachkommen in Bern und Zürich befreit. | |
| Erbvorbezug | Lebzeitige Zuwendung an einen künftigen gesetzlichen Erben, die im Erbfall auf dessen Erbteil angerechnet (ausgeglichen) wird (Art. 626/627 ZGB). | Erbvoraus, Vorempfang |
| Ergänzungsleistungen (EL) | Bedarfsabhängige Leistungen von Bund und Kanton zur AHV/IV; im Heim zählen Tagestaxe, persönliche Auslagen und KVG-Prämien gegen Renten und Vermögensverzehr. | |
| Gemischte Schenkung | Übertragung gegen Gegenleistung, die unter dem Verkehrswert liegt; die nicht gedeckte Differenz gilt als Zuwendung (Vermutung ab ca. 25 % Differenz, BGE 2C_785/2020). | Teilschenkung, Schenkkauf |
| Grundbuchgebühr | Gebühr für die Grundbuch-Umschreibung bei der lebzeitigen Übertragung (ZH: 1 ‰ des Verkehrswerts, min. CHF 100); im Erbfall nicht anfallend. | |
| Grundstückgewinnsteuer | Kantionale Steuer auf dem Gewinn bei entgeltlicher Veräusserung; bei Erbfall, Schenkung, Erbvorbezug und gemischter Schenkung vollständiger Aufschub (BGer 9C_271/2025); der Erwerber übernimmt die latente Steuer. | Liegenschaftsgewinnsteuer || Handänderungssteuer | Kantionale Abgabe beim Eigentumswechsel an Liegenschaften; Bern 1.8 % (Nachkommen und Erbgang befreit), Zürich keine (abgeschafft per 1.1.2005). | |
| Hotellerietaxe | Kosten für Wohnen und Verpflegung im Heim, voll zulasten des Bewohners. | Tarif SO |
| Kantonsmodell | Versionierter Parametersatz je Kanton (Steuersätze und Befreiungen, Bemessung der gemischten Schenkung, EL-Parameter) mit Quelle und Stichtag. | Kantonprofil |
| Notariatsgebühr | Gebühr des Notars für die Beurkundung der lebzeitigen Übertragung (ZH: 1 ‰ des Verkehrswerts, min. CHF 100); im Erbfall nicht anfallend. | |
| Liegenschaftssteuer | Jährliche Objektsteuer auf dem vollen Grundstückswert ohne Schuldenabzug; Bern: fakultative Gemeindesteuer max. 1.5 ‰; Zürich: keine. | Liegenschaftensteuer, Grundsteuer |
| Pfandeinbehalt | Sicherheiten (z. B. Grundpfand, Schuldbrief, Abtretung) zugunsten der EL- oder Fürsorgestelle für rückzahlbare Vorschüsse; im Simulator generisch, ohne kantonale Besonderheiten abgebildet (E7). | |
| Pflegebeitrag nach Plateaus | OKP-Beitrag an die Pflegekosten im Heim in 12 Stufen (Plateaus zu 20 Minuten; CHF 9.60–115.20 pro Tag, Art. 7a Abs. 3 KLV), festgelegt nach Ermittlung des Pflegebedarfs; im Simulator generisch nach Bundesrecht abgebildet (E7). | Tarif ASP |
| Pflegestufe | Stufe 1–12, abgeleitet aus dem täglich ermittelten Pflegebedarf in Minuten. | Pflegegrad |
| Pflichtteil | Nicht entziehbarer Mindesterbteil von Nachkommen und Ehegatten; seit 1.1.2023 die Hälfte des gesetzlichen Erbanspruchs (Art. 470/471 ZGB). | Pflichtanteil |
| Prognosezeitraum | Zeitraum ab Pflegeheim-Eintritt, über den laufende Kosten, EL-Bezug und Beteiligungen summiert werden (einstellbar; E4). | Betrachtungshorizont |
| Restfinanzierung | Der nach OKP-Beitrag und Eigenanteil verbleibende Rest der anerkannten Pflegekosten, getragen von Kanton oder Gemeinde (Art. 25a Abs. 5 KVG). | |
| Rückzahlbare Vorschüsse | Von der EL- oder Fürsorgestelle vorfinanzierte Heim- und Lebenshaltungskosten, die aus Nachzahlungen oder aus dem Nachlass zurückzuzahlen sind (Art. 22 ELV, kantonales Sozialrecht). | Bevorschussung |
| Schenkung | Unentgeltliche Übertragung des Hauses zu Lebzeiten (Art. 239 OR); steuerbar am Liegenschaftsort. | |
| Schenkungssteuer | Kantionale (teils gemeindliche) Steuer auf unentgeltlichen Zuwendungen unter Lebenden; meist gleicher Tarif wie bei der Erbschaftssteuer. | |
| Sozialhilfe-Rückgriff auf Erben | Kantionale Rückerstattung bezogener Sozialhilfe aus dem Nachlass, für Nachkommen und Ehegatten in der Praxis meist auf den Pflichtteil begrenzt (SKOS-Richtlinien, kantonal verschieden). | |
| Steuerbare Zuwendung | Steuerbasis der Erb-/Schenkungssteuer: beim Erbfall und bei der Schenkung der massgebende Wert der Liegenschaft (BE: amtlicher Wert; ZH: Verkehrswert), bei der gemischten Schenkung die nicht gedeckte Differenz zwischen Wert und Gegenleistung. | |
| Steuerwert | Von der Steuerbehörde für die Vermögenssteuer angesetzter Wert der Liegenschaft; heisst im Kanton Bern «amtlicher Wert». Bern bemisst die Erb-/Schenkungsteuer danach, Zürich nach dem Verkehrswert. | |
| Tagestaxe | Vom Heim verrechneter Tagespreis (Bestandteile: Pflegetaxe, Betreuungstaxe, Hotellerietaxe); für die EL gilt ein kantinaler Höchstbetrag (BE 180.55–203.55 je Pflegestufe; ZH 268.–). | EL-Heimtaxe |
| Verkehrswert | Marktmässiger Wert der Liegenschaft im Zeitpunkt der Übertragung. | Marktwert |
| Vermögensschwelle | Reinvermögen, das für einen EL-Anspruch unterhalb der Schwelle liegen muss (alleinstehend CHF 100 000/200 000; exakt CHF 100 000 → kein Anspruch, Art. 9a Abs. 1 ELG, SR 831.30); eine selbstbewohnte Liegenschaft im Eigentum des Elternteils bleibt ausser Acht, solange er sie bewohnt (Art. 9a Abs. 2 ELG). | Vermögensgrenze |
| Vermögenssteuer | Jährliche Steuer von Kanton und Gemeinde auf dem Reinvermögen; die Liegenschaft zählt mit ihrem Steuerwert. | |
| Vermögensverzehr | EL-Anrechnung von Vermögen oberhalb des Freibetrags (CHF 30 000/50 000) als Einkommen; Basis 1/15 des über CHF 30 000 übersteigenden Vermögens, für Altersrentner 1/10, im Heim kantonale Erhöhung auf max. 1/5 pro Jahr (Art. 11 Abs. 1 lit. c und Abs. 2 ELG, SR 831.30); bewohnte eigene Liegenschaft nur mit dem über CHF 112 500 übersteigenden Netto-Wert (Art. 11 Abs. 1 lit. c ELG). | Vermögenseinsatz |
| Verwandtenunterstützung | Subsidiäre zivilrechtliche Unterhaltspflicht von Verwandten in Notlagen (Art. 328 ZGB); gegenüber Heimkosten in der Praxis selten durchgesetzt, wird als Hinweis ausgewiesen. | |
| Wohnrecht/Niessbrauch des Elternteils | Bei lebzeitiger Übertragung vorbehaltenes Recht des Elternteils, selbst weiter im Haus zu wohnen (Wohnrecht, Art. 776 ff. ZGB) bzw. das Haus umfassend zu nutzen und die Erträge zu ziehen (Niessbrauch, Art. 745 ff. ZGB); wirkt im Modell auf die Zuordnung des Eigenmietwert-Effekts (E3, E6) und ist beim Erbfall ohne Wirkung — der Erblasser kann für sich kein Wohnrecht vorbehalten, weil er mit dem Eigentumsübergang wegfällt. | |
