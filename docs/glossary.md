# Glossar — Erbschafts-Simulator CH

Die Begriffe hier sind die verbindlichen Namen; die in der Spalte «Vermeiden» aufgeführten Wörter dürfen in Anforderungen, Anwendung und Dokumentation für dieses Konzept nicht verwendet werden. Stand: 17. Dezember 2026 (Stage 1; E7 und E9 umgesetzt).

**Single Source of Truth:** Dieses Dokument ist die einzige Quelle für Begriffe, Definitionen und Varianten. `public/glossar.html` und `public/src/ui/glossar-daten.js` werden daraus mit `node scripts/generate-glossar.mjs` erzeugt und nicht von Hand bearbeitet.

| Begriff | Definition | Vermeiden | Varianten |
|---------|------------|-----------|-----------|
| Bemessungssatz | Kantonal geregelter Massstab, mit dem die steuerbare Zuwendung einer gemischten Schenkung aus der Differenz zwischen Wert und Gegenleistung ermittelt wird (BE: Differenz zum amtlichen Wert; ZH: Differenz zum Verkehrswert). | | |
| Betreuungstaxe | Nicht krankenversicherungspflichtige Betreuungsleistungen des Heims. | | |
| Drittauszahlung | Direkte Auszahlung von EL an Krankenversicherer und Heim statt an die bezugsberechtigte Person; Reihenfolge: KVG-Prämie, persönliche Auslagen, Heim bis zur Höhe der Tagestaxe. | Betragsgutschrift, Direktzahlung | |
| E9 (EL: selbstbewohntes Haus) | Entscheid E9 (17.12.2026): Die selbstbewohnte Liegenschaft im Eigentum des Elternteils wird bei Vermögensschwelle und Vermögensverzehr gesetzeskonform behandelt. | | |
| Eigenanteil Pflege | Beteiligung des Bewohners an den Pflegekosten; Kantone können sie ganz oder teilweise übernehmen. | | |
| Eigenmietwert | Steuerbarer fiktiver Mietwert selbstbewohnten Wohneigentums; steuerbar bis 31.12.2028, schweizweit abgeschafft per 1.1.2029. | | |
| EL-Freibetrag (Vermögen) | Bei der Verzehr-Basis ausser Acht gelassener Betrag des flüssigen Vermögens (Ehepaare: CHF 50 000). | | |
| EL-Rückerstattung durch Erben | Nach dem Tod der EL-beziehenden Person schulden die Erben die bezogenen Leistungen aus dem Nachlass; bei Ehepaaren erst beim Zweitverstorbenen. | | EL-Rückerstattung |
| EL-Tageshöchstbetrag | Kantonal fester Höchstansatz je Pflegestufe für die im EL-Anspruch anerkannten Pflegekosten; anerkannt wird die tatsächliche Heim-Tagestaxe, höchstens dieser Betrag. | | |
| Erbfall | Übertragung des Hauses mit dem Tod des Eigentümers, von Gesetzes wegen oder per letztwilliger Verfügung. Im Modell ergibt sich das Erbjahr (Todesjahr) aus Heimeintrittsjahr + Prognosejahre − 1 für alle Übertragungswege gleich; die Bewohner-Reihe (Heim, EL) endet im Todesjahr (E11). | | |
| Erb-/Schenkungssteuer | Gemeinsame Position für die kantonale Steuer auf dem Erwerb von Todes wegen (Erbschaftssteuer) bzw. auf unentgeltliche Zuwendungen unter Lebenden (Schenkungssteuer). | | |
| Erbschaftssteuer | Kantonale (teils gemeindliche) Steuer auf dem Erwerb von Todes wegen. | | |
| Erbvorbezug | Lebzeitige Zuwendung an einen künftigen gesetzlichen Erben, die im Erbfall auf dessen Erbteil angerechnet (ausgeglichen) wird. | Erbvoraus, Vorempfang | |
| Ergänzungsleistungen (EL) | Bedarfsabhängige Leistungen von Bund und Kanton zur AHV/IV; im Heim zählen anerkannte Ausgaben gegen Renten und Vermögensverzehr. | | Ergänzungsleistungen |
| Gemischte Schenkung | Übertragung gegen Gegenleistung, die unter dem Verkehrswert liegt; die nicht gedeckte Differenz gilt als Zuwendung. Ein symbolischer Kaufpreis («1-CHF-Schenkung») gilt substanzbezogen als gemischte Schenkung und schützt nicht vor Steuer oder EL-Anrechnung. | Teilschenkung, Schenkkauf | gemischte Schenkung |
| Grundbuchgebühr | Gebühr für die Grundbuch-Umschreibung bei der lebzeitigen Übertragung; im Erbfall nicht anfallend. | | |
| Grundstückgewinnsteuer | Kantonale Steuer auf dem Gewinn bei entgeltlicher Veräusserung. | Liegenschaftsgewinnsteuer | |
| Handänderungssteuer | Kantonale Abgabe beim Eigentumswechsel an Liegenschaften. | | |
| Hotellerietaxe | Kosten für Wohnen und Verpflegung im Heim. | Tarif SO | |
| KVG-Prämie | Grundversicherungs-Prämie nach KVG; im Modell mit dem Bundes-Default gerechnet (bund.json `kvgPraemieDefault`; Modellannahme, FR-013). | | |
| Kantonsmodell | Versionierter Parametersatz je Kanton (Steuersätze und Befreiungen, Bemessung der gemischten Schenkung, EL-Parameter) mit Quelle und Stichtag. | Kantonprofil | |
| Notariatsgebühr | Gebühr des Notars für die Beurkundung der lebzeitigen Übertragung; im Erbfall nicht anfallend. | | |
| Liegenschafts-Freibetrag im Verzehr | Betrag, bis zu dem die selbstbewohnte Liegenschaft im Vermögensverzehr ausser Ansatz bleibt. | | |
| Liegenschaftssteuer | Jährliche Objektsteuer auf dem vollen Grundstückswert ohne Schuldenabzug; Bern: fakultative Gemeindesteuer max. 1.5 ‰; Zürich: keine. | Liegenschaftensteuer, Grundsteuer | |
| Pfandeinbehalt | Sicherheiten (z. B. Grundpfand, Schuldbrief, Abtretung) für rückzahlbare Vorschüsse; im Simulator generisch abgebildet (E7). | | |
| Pflegebeitrag nach Plateaus | OKP-Beitrag an die Pflegekosten im Heim nach Plateaus zu 20 Minuten, festgelegt nach Ermittlung des Pflegebedarfs; im Simulator generisch nach Bundesrecht abgebildet (E7). | Tarif ASP | |
| Pflegestufe | Stufe 1–12, abgeleitet aus dem täglich ermittelten Pflegebedarf in Minuten. | Pflegegrad | |
| Persönliche Auslagen | Kantonaler Pauschalbetrag für persönliche Auslagen des Bewohners; im Modell mit dem kantonalen Satz pro Monat × 12 gerechnet (Modellannahme). | | |
| Pflichtteil | Nicht entziehbarer Mindesterbteil von Nachkommen und Ehegatten. | Pflichtanteil | |
| Prognosezeitraum | Zeitraum ab Pflegeheim-Eintritt, über den laufende Kosten, EL-Bezug und Beteiligungen summiert werden (einstellbar; E4); das Erbjahr (Todesjahr) ist das Ende des Prognosezeitraums (Heimeintrittsjahr + Prognosejahre − 1, E11). | Betrachtungshorizont | |
| Restfinanzierung | Der nach OKP-Beitrag und Eigenanteil verbleibende Rest der anerkannten Pflegekosten, getragen von Kanton oder Gemeinde. | | |
| Rückzahlbare Vorschüsse | Von der EL- oder Fürsorgestelle vorfinanzierte Heim- und Lebenshaltungskosten, die aus Nachzahlungen oder aus dem Nachlass zurückzuzahlen sind (kantonales Sozialrecht). | Bevorschussung | |
| Schenkung | Unentgeltliche Übertragung des Hauses zu Lebzeiten; steuerbar am Liegenschaftsort. | | |
| Schenkungssteuer | Kantonale (teils gemeindliche) Steuer auf unentgeltlichen Zuwendungen unter Lebenden; meist gleicher Tarif wie bei der Erbschaftssteuer. | | |
| Selbstdefizit | Jährlicher Fehlbetrag im Heim, den der Elternteil nach Abzug der Renten selbst trägt (Heimkosten sowie persönliche Auslagen und KVG-Prämie), wenn kein EL-Anspruch besteht (E10); er wird vom Vermögensstand Elternteil abgebucht, höchstens bis zu dessen Nullpunkt; der ungedeckte Rest wird von Verwandtenunterstützung und Sozialhilfe getragen. | | |
| Sozialhilfe | Wirtschaftliche Hilfe der Gemeinde für Personen in Not; im Modell deckt sie den ungedeckten Teil des Selbstdefizits nach Verbrauch des Vermögens und nach Abzug der Verwandtenunterstützung (Annahme); der Vermögensstand Elternteil bleibt bei 0. | | |
| Sozialhilfe-Rückgriff auf Erben | Kantonale Rückerstattung bezogener Sozialhilfe aus dem Nachlass für Nachkommen und Ehegatten (kantonal verschieden). | | Sozialhilfe-Rückgriff |
| Steuerbare Zuwendung | Steuerbasis der Erb-/Schenkungssteuer; Bemessung je Kanton und Übertragungsweg. | | |
| Steuerwert | Von der Steuerbehörde für die Vermögenssteuer angesetzter Wert der Liegenschaft; heisst im Kanton Bern «amtlicher Wert». | | |
| Tagestaxe | Vom Heim verrechneter Tagespreis (Bestandteile: Pflegetaxe, Betreuungstaxe, Hotellerietaxe). | EL-Heimtaxe | |
| Verkehrswert | Marktmässiger Wert der Liegenschaft im Zeitpunkt der Übertragung. | Marktwert | |
| Vermögen des Kindes | Für die Verwandtenunterstützung massgebendes Vermögen des Kindes: eingetragenes Vermögen des Kindes plus Netto-Wert des verschenkten Hauses (Verkehrswert − Hypothek − Gegenleistung), solange es dem Kind gehört; daraus wird der Vermögensverzehr nach Altersquote berechnet. | | |
| Vermögen EL | Massgebendes Vermögen des Elternteils für die Vermögensschwelle: Vermögensstand Elternteil plus Schenkungs-Anrechnung und Liegenschaft netto, soweit der Elternteil Eigentümer ist; eine selbstbewohnte Liegenschaft bleibt ausser Acht. | | |
| Vermögensschwelle | Reinvermögen, das für einen EL-Anspruch unterhalb der Schwelle liegen muss. | Vermögensgrenze | |
| Vermögensstand Elternteil | Flüssiges Reinvermögen des Elternteils im Jahresraster: Stand am Jahresanfang vor Verzehr oder Selbstzahlung und Stand am Jahresende nach der Abbuchung (E10), mindestens 0; die Liegenschaft wird bei Bedarf verwertet. | | |
| Vermögenssteuer | Jährliche Steuer von Kanton und Gemeinde auf dem Reinvermögen; die Liegenschaft zählt mit ihrem Steuerwert. | | |
| Vermögensverzehr | EL-Anrechnung von Vermögen oberhalb des Freibetrags als Einkommen. Nach E10 wird der Verzehr je Jahr auf dem aktuellen Vermögensstand Elternteil neu berechnet und im EL-Jahr davon abgebucht; ohne EL-Anspruch mindert das Selbstdefizit den Vermögensstand Elternteil. | Vermögenseinsatz | |
| Verwandtenunterstützung | Subsidiäre zivilrechtliche Unterhaltspflicht von Verwandten in Notlagen; der Beitrag des Kindes wird nur bei Bedarf des Elternteils (Vermögen null, Selbstdefizit > 0) aus dem Einkommen und Vermögen des Kindes (inkl. verschenktem Haus) berechnet. | | |
| Wohnrecht | Recht des Elternteils, nach der lebzeitigen Übertragung selbst weiter im Haus zu wohnen (Art. 776 ff. ZGB); strikt persönlich gebunden, nicht übertragbar, nicht vererbbar, erlischt mit dem Tod. Im Modell wirkt es auf die Zuordnung der laufenden Kosten; beim Erbfall ohne Wirkung — der Erblasser kann für sich kein Wohnrecht vorbehalten, weil er mit dem Eigentumsübergang wegfällt. Abgegrenzt vom Niessbrauch. | | |
| Niessbrauch | Umfassendes Nutzungsrecht am Haus: der Niessbraucher darf das Haus nutzen, vermieten und die Erträge ziehen (Art. 745 ff. ZGB); nicht übertragbar, erlischt mit dem Tod des Berechtigten (höchstens 100 Jahre). In der Praxis kommt er zum Zug, wenn das Elternteil die Erträge behalten will; im Modell bewusst nicht enthalten (nur das Wohnrecht ist gemodelt). Abgegrenzt vom Wohnrecht, das nur das Selbstwohnen umfasst. | | |
