# Requirements — Erbschafts-Simulator CH

**Projekt:** Vergleich Erbfall, Schenkung, gemischte Schenkung eines Hauses inkl. Pflegeheimkosten
**Stand:** 17. Dezember 2026 · Stage 1 (Requirements) abgeschlossen; E9-Nachführung EL/Haus per 17.12.2026; E10/E11-Nachführung per 27.12.2026
**Ursprung und Entscheidungsprotokoll:** [bobcat7849/home#2](https://github.com/bobcat7849/home/issues/2)
**Glossar:** [docs/glossary.md](glossary.md)

## 1 Vision und Ausgangslage

Ein Simulator für Privatpersonen vergleicht die Wege, ein Haus in der Schweiz auf ein Kind zu übertragen: **Erbfall**, **Schenkung**, **gemischte Schenkung**. Eingaben: Wert des Hauses (Verkehrs- und Steuerwert), Zeitpunkt der Übertragung, Zeitpunkt des Pflegeheim-Eintritts, einfache Finanzdaten des Elternteils. Ausgaben: anfallende **Steuern und Abgaben**, **laufende Kosten inklusive Steuerfolgen** und die **Beteiligung der empfangenden Person an den Pflegeheimkosten** (rückzahlbare Vorschüsse und Rückgriff im Erbfall).

Veröffentlicht wird der Simulator als statische, rein client-seitige Website auf **GitHub Pages**; alle Berechnungen laufen lokal im Browser, Eingaben verlassen das Gerät nicht.

**Rolle:** Privatperson (Laie; typischerweise das erwachsene Kind, das mit den Eltern plant). Keine Fachrolle in V1.

## 2 Entscheidungen (Nutzerantworten vom 16.12.2026; E9 vom 17.12.2026)

| Nr | Bereich | Entscheidung |
|----|---------|--------------|
| E1 | Kantone V1 | **Bern und Zürich** als Pilotkantone; Ausbau später. |
| E2 | Empfänger/Konstellation | Nur **direktes Kind**; Elternteil **verwitwet** (Einzelperson). |
| E3 | Nutzung/Wohnrecht | Haus **selbstbewohnt**; bei lebzeitiger Übertragung zwei Varianten: **ohne und mit vorbehaltenem Wohnrecht** (Niessbrauch bewusst abgegrenzt, nicht im Modell); vermietet ausserhalb V1. |
| E4 | Zeitpunkte/Prognose | **Jahresgenau** genügt; Prognosezeitraum einstellbar, **Default 10 Jahre** ab Pflegeheim-Eintritt. |
| E5 | Finanzdaten | **Einfache Erfassung** (wenige Felder: AHV/IV-Rente, Pensionskassenrente, übriges Reinvermögen) mit Plausibilitätshinweisen. |
| E6 | Unterhaltskosten | **Inklusive Steuerfolgen**: Eigenmietwert-Effekt und Vermögenssteuer-Effekt je Eigentümer. |
| E7 | Pflegeheimmodell | **Generisch nach Bundesrecht**: Eigenanteil max. CHF 23.00/Tag, OKP-Plateaus CHF 9.60–115.20/Tag (12 Stufen), EL-Rückerstattung durch Erben nach Art. 16a/16b ELG (10 Jahre, Nachlass > CHF 40 000). «Art. 441 Abs. 3 ZGB» und die Begriffe «Tarif ASP/SO», «Betragsgutschrift», «Pfandeinbehalt» sind kantonsspezifisch und **verworfen** bzw. nur generisch abgebildet. |
| E8 | Veröffentlichung | **Eigenes Produkt-Repo** (dieses), Projektseite `https://<user>.github.io/erbschafts-simulator-ch`, **automatisches Deploy per GitHub-Actions-Workflow** bei Push auf `main`. |
| E9 | EL: selbstbewohntes Haus | **Gesetzeskonform statt Vereinfachung** (17.12.2026): Die selbstbewohnte Liegenschaft zählt, solange der Elternteil Eigentümer ist und selbst bewohnt, **nicht** zum Reinvermögen für die Vermögensschwelle (Art. 9a Abs. 2 ELG, SR 831.30) und im Vermögensverzehr nur mit dem **CHF 112 500 übersteigenden Wert** (Art. 11 lit. c ELG); beide Quellen mit Stichtag 1.1.2026 (konsolidierte ELG-Ausgabe, Fedlex `eli/cc/2007/804/20260101`). Nach lebzeitiger Übertragung (Schenkung) ist der Elternteil nicht mehr Eigentümer — die Transfer-Engine-Ereignisfolge bleibt massgebend. Ersetzt das bisherige Modell «Haus zählt ungekürzt zum EL-Vermögen» (unzulässige Vereinfachung). Die EL-Rückerstattung durch Erben (FR-014, Art. 16a/16b ELG) bleibt unverändert: Sie rechnet auf bezogenen Leistungen auf, nicht auf Vermögen. |
| E10 | Dynamischer Vermögensverzehr | **Dynamischer Vermögensverzehr** (27.12.2026): ohne EL-Anspruch zahlt der Elternteil die Heimkosten (inkl. persönliche Auslagen und KVG-Prämie) abzüglich Renten aus dem Vermögensstand; die Schwelle wird je Jahr am Stand des Jahresanfangs geprüft; die Liegenschaft wird bei Bedarf verwertet (D5); der Vermögensstand fällt höchstens auf 0 (Floor 0) mit Kennzeichnung; der ungedeckte Teil des Selbstdefizits wird von Verwandtenunterstützung und Sozialhilfe getragen (Sozialhilfe = Selbstdefizit − Verwandtenunterstützung; Annahme; E12). |
| E11 | Erbjahr | **Erbjahr = Ende des Prognosezeitraums** (27.12.2026): Heimeintrittsjahr + Prognosejahre − 1, in allen Wegen identisch; die Bewohner-Reihe (Heim, EL) endet im Todesjahr; das Erbjahr ist kein Formulareingabefeld (readonly abgeleitet). |
| E12 | Verwandtenunterstützung | **Verwandtenunterstützung als Position** (27.12.2026): Das Kind trägt gemäss SKOS-Richtlinien D.4.3 bei: ½ × (steuerbares Einkommen + Vermögensverzehr − Pauschale für gehobene Lebensführung). Pauschale CHF 120 000/180 000 je Jahr, je Kind +CHF 20 400; Vermögensfreibetrag CHF 250 000/500 000, je Kind +CHF 40 000; Vermögensverzehr 1/60 bis 1/20 nach Alter. Subsidiär nur bei Bedarf des Elternteils: Vermögen des Elternteils null (Vermögensstand und Liegenschaft aufgebraucht) und Selbstdefizit > 0; der Beitrag ist auf das Restdefizit (ungedeckter Teil des Selbstdefizits nach Verbrauch des Vermögens) gedeckelt; den Rest trägt die Sozialhilfe (Annahme; der Vermögensstand Elternteil bleibt bei 0). Das verschenkte Haus zählt zum Vermögen des Kindes; die Summe über die Heimjahre fliesst in die Beteiligung des Kindes ein. |

## 3 Fachdomäne und vereinfachte Modellwelt

### 3.1 Bundesrechtliche Basis (Rechtstand Dezember 2026)

- **Pflegeheimkosten:** Pflegetaxe nach 12 Pflegestufen (Plateaus zu 20 Minuten; OKP-Beitrag CHF 9.60–115.20/Tag, Art. 7a Abs. 3 KLV); Eigenanteil des Bewohners max. CHF 23.00/Tag (20 % des Höchstbeitrags; Art. 25a Abs. 5 KVG, Art. 7c KLV); Restfinanzierung durch Kanton/Gemeinde; Betreuungs- und Hotellerietaxe voll zulasten des Bewohners.
- **EL im Heim:** anerkannte Ausgaben = Tagestaxe (kantonal begrenzbar, Art. 10 Abs. 2 ELG), Betrag für persönliche Auslagen (kantonal) und KVG-Prämien; anrechenbare Einnahmen: Renten, Vermögensertrag und Vermögensverzehr (Basis: Reinvermögen über Freibetrag CHF 30 000/50 000; Verzehr 1/15, für Altersrentner 1/10, im Heim kantonal erhöhbar bis max. 1/5, Art. 11 Abs. 1 lit. c und Abs. 2 ELG); Vermögensschwelle CHF 100 000/200 000 — Anspruch nur bei Reinvermögen unterhalb der Schwelle, exakt 100 000 → kein Anspruch (Art. 9a Abs. 1 ELG). Selbstbewohnte Liegenschaft (E9): nicht zum Reinvermögen der Vermögensschwelle, solange der Elternteil Eigentümer ist und selbst bewohnt (Art. 9a Abs. 2 ELG); im Vermögensverzehr nur mit dem CHF 112 500 übersteigenden Wert (Art. 11 lit. c ELG); nach lebzeitiger Übertragung ist der Elternteil nicht mehr Eigentümer — die Transfer-Engine-Ereignisfolge bleibt massgebend. EL-Anmeldung innert 6 Monaten ab Heimeintritt (Art. 12 Abs. 2 ELG).
- **Beteiligung des Kindes:** rückzahlbare Vorschüsse der EL-/Fürsorgestelle (generisch, ohne kantonale Pfandbesonderheiten); Drittauszahlung ans Heim (Art. 21c ELV); nach dem Tod EL-Rückerstattung durch Erben: EL der letzten 10 Jahre, soweit der Nachlass CHF 40 000 übersteigt (Art. 16a/16b ELG, seit 1.1.2021); Sozialhilfe-Rückgriff kantonal aus dem Nachlass (SHG BE Art. 42/43, SHG ZH § 28); Verwandtenunterstützung als jährlicher Beitrag des Kindes nur bei Bedarf des Elternteils (Vermögen des Elternteils null und Selbstdefizit > 0; Art. 328/329 ZGB, SKOS-Richtlinien D.4.3; E12), den Rest des Selbstdefizits trägt die Sozialhilfe (Annahme).
- **Erbrecht:** Pflichtteil = Hälfte des gesetzlichen Erbanspruchs (Nachkommen, Ehegatte; Art. 470/471 ZGB, Rev. per 1.1.2023); lebzeitige Zuwendung ans Kind = Erbvorbezug (Art. 626/627 ZGB); Herabsetzung bei Pflichtteilsverletzung (Art. 522/527 ZGB).
- **Modellgrenze:** Der Eigenmietwert entfällt schweizweit per **1.1.2029** (Systemwechsel Wohneigentumsbesteuerung; Bundesbeschluss in Kraft gesetzt per 1.4.2026); mit ihm entfällt bei selbstbewohntem Wohneigentum der Abzug der Unterhaltskosten. Prognosen über den Horizont 2028 hinaus sind mit heutigem Recht nicht ohne Weiteres vergleichbar; der Simulator kennzeichnet das (C-002 Stichtag).

### 3.2 Kantonsmodelle Bern und Zürich (verifizierte Regeln, Stand Dezember 2026)

**Bern (BE)**

- Erb- und Schenkungssteuer: **Nachkommen steuerfrei** (Art. 9 ESchG BE); Steuerbar sind bernische Liegenschaften bzw. Zuwendungen von Personen mit Wohnsitz BE. Übrige Empfänger: progressiver Grundtarif 1.0–2.5 %, multipliziert ×6/×11/×16 je Verwandtschaftsgrad; Abzug CHF 12 000 (innert 5 Jahren nur einmal).
- Bewertung: amtlicher Wert (wie für die Vermögenssteuer).
- Gemischte Schenkung: steuerbar ist die Differenz zwischen Leistung und Gegenleistung; eine gemischte Schenkung wird bejaht, wenn die Gegenleistung höchstens dem amtlichen Wert entspricht (TaxInfo BE zu Art. 8/15 ESchG).
- Grundstückgewinnsteuer: bei Schenkung, Erbvorbezug und gemischter Schenkung **vollständiger Aufschub** — neue Praxis per Juni 2026 nach BGer 9C_271/2025 (BGE 152 II 437); der Erwerber übernimmt die latente Steuer.
- Handänderungssteuer: 1.8 % (Käufer); Übertragungen an Nachkommen und der Erbgang sind befreit; Hauptwohnsitzerleichterung (erste CHF 800 000 auf Gesuch steuerfrei) (HG BE).
- Liegenschaftssteuer: fakultative Gemeindesteuer, max. 1.5 ‰.
- EL-Tagestaxe-Höchstbetrag: CHF 180.55–203.55 je Pflegestufe (Heime auf der Pflegeheimliste), übrige Heime CHF 135.– (BSV-Mitteilungen Nr. 497, Stand 2025).

**Zürich (ZH)**

- Erb- und Schenkungssteuer: **Nachkommen steuerfrei** (§ 11 ESchG ZH, LS 632.1); Bemessung nach dem Verkehrswert (per Todestag bzw. im Schenkungszeitpunkt). Übrige Empfänger: einfache Steuer progressiv, Faktor 1–6, kantonale Freibeträge (z. B. Eltern CHF 200 000); übliche Gelegenheitsgeschenke bis CHF 5 000 steuerfrei.
- Gemischte Schenkung: steuerbar ist die nicht gedeckte Differenz; Vermutung ab ca. 25 % Differenz zwischen Wert und Gegenleistung (BGE 2C_785/2020; Zürcher Richtschnur).
- Grundstückgewinnsteuer: kommunal, progressiv, Besitzesdauerermässigung bis 50 % nach 20 Jahren; bei Schenkung, Erbgang und gemischter Schenkung vollständiger Aufschub (nunmehr Bundesrecht, BGer 9C_271/2025).
- Handänderungssteuer: **keine** (abgeschafft per 1.1.2005); nur Notariats- und Grundbuchgebühren (je 1 ‰, min. CHF 100).
- Liegenschaftssteuer: **keine**.
- EL-Tagestaxe-Höchstbetrag: max. CHF 268.–/Tag (zzgl. Patientenbeteiligung) (BSV-Mitteilungen Nr. 497, Stand 2025); Liegenschaftenneubewertung 2026 (Weisung 2026) aktualisiert die Steuerwerte.

**Konsequenz für den Vergleich:** Da das Kind in beiden Kantonen erbschafts- und schenkungssteuerfrei ist, entscheidet der Vergleich der Wege primär über die laufenden Kosten (Eigenmietwert, Vermögenssteuer, Liegenschaftssteuer) und die Pflegeheimfinanzierung (EL-Anspruch, rückzahlbare Vorschüsse, EL-Rückerstattung durch Erben) — nicht über einmalige Erb-/Schenkungsteuern. Die EL-Rechnung prüft Schwelle und Verzehr nach E10 je Jahr auf dem aktuellen Vermögensstand.

### 3.3 Keine Rechts- und Steuerberatung (verbindlich für alle Ausgaben)

- Der Simulator ersetzt keine Rechts-, Steuer- oder Sozialberatung; jede Ergebnisseite zeigt einen Disclaimer (FR-018).
- Es gelten **vereinfachte Kantonsmodelle**: ein Parametersatz je Kanton mit Quelle und Stichtag (C-002).
- Bewusst nicht abgebildet (V1): Bewertungsgutachten und amtliche Wert-Ermittlung (Werte gibt der Nutzer ein), Schenkungswillen- und Beweislast-Fragen, mutwillige Verarmung und EL-Vermögensverwertungsauflagen, Steuerrulings, Gemeinde-/Kirchensteuer-Splits (pauschal), Hilflosenentschädigung (Hinweis genügt), EFAS/einheitliche Finanzierung (ab ca. 2028/2032; nur Hinweis).

## 4 Funktionale Anforderungen

| ID | Titel | User Story | Priorität | Status |
|----|-------|------------|-----------|--------|
| FR-001 | Liegenschaftswerte erfassen | Als Privatperson möchte ich Verkehrswert, Steuerwert und allfällige Hypothek des Hauses erfassen, damit Steuern und EL auf den massgebenden Wertgrundlagen beruhen. | High | Offen |
| FR-002 | Kanton wählen | Als Privatperson möchte ich den Kanton am Liegenschaftsort wählen (V1: Bern oder Zürich), damit die Regeln des richtigen Kantonsmodells gelten. | High | Offen |
| FR-003 | Übertragungsangaben erfassen | Als Privatperson möchte ich die Angaben für Erbfall, Schenkung und gemischte Schenkung (mit Kaufpreis/Gegenleistung) erfassen, damit alle drei Wege automatisch berechnet und verglichen werden. | High | Offen |
| FR-004 | Zeitpunkte erfassen | Als Privatperson möchte ich das Jahr der lebzeitigen Übertragung (Schenkung/gemischte Schenkung), die Gegenleistung, das Wohnrecht und den Pflegeheim-Eintritt angeben, damit die Reihenfolge der Ereignisse die Folgen bestimmt; das Erbjahr ergibt sich als Ende des Prognosezeitraums (E11). | High | Offen |
| FR-005 | Familienkonstellation erfassen | Als Privatperson möchte ich Beziehung zum Elternteil (V1: direktes Kind) und dessen Zivilstand (V1: verwitwet) angeben, damit Freibeträge, Pflichtteile und EL-Rechnung stimmen. | High | Offen |
| FR-006 | Finanzlage erfassen | Als Privatperson möchte ich Renten (AHV/IV, Pensionskasse) und übriges Reinvermögen des Elternteils sowie steuerbares Einkommen, Vermögen, Alter und Haushalt des Kindes erfassen, damit EL-Anspruch, Kostbeteiligung und Verwandtenunterstützung berechenbar sind. | High | Offen |
| FR-007 | Nutzung und Wohnrecht erfassen | Als Privatperson möchte ich angeben, wie das Haus genutzt wird (V1: selbstbewohnt) und ob bei lebzeitiger Übertragung ein Wohnrecht vorbehalten bleibt, damit Bewertung und EL-Rechnung korrekt sind. | High | Offen |
| FR-008 | Erb- und Schenkungssteuer berechnen | Als Privatperson möchte ich je Übertragungsweg die Erbschafts- bzw. Schenkungssteuer nach Kantonsmodell berechnet bekommen (inkl. Befreiung direkter Nachkommen in BE und ZH), damit ich die Steuerlast vergleichen kann. | High | Offen |
| FR-009 | Gemischte Schenkung besteuern | Als Privatperson möchte ich für die gemischte Schenkung die steuerbare Zuwendung nach kantonalen Regeln berechnet bekommen (BE: Differenz zum amtlichen Wert; ZH: Differenz zum Verkehrswert, Vermutung ab ca. 25 %), damit dieser Weg vergleichbar bleibt. | High | Offen |
| FR-010 | Transferabgaben ausweisen | Als Privatperson möchte ich anfallende Handänderungssteuer (BE: 1.8 %, Nachkommen befreit; ZH: keine) und die Grundstückgewinnsteuer-Folgen (vollständiger Aufschub bei Schenkung und gemischter Schenkung) ausgewiesen bekommen, damit die einmaligen Kosten vollständig sind. | Medium | Offen |
| FR-011 | Laufende Kosten berechnen | Als Privatperson möchte ich die laufenden Kosten je Jahr und Person berechnet bekommen (Liegenschaftssteuer, Vermögenssteuer-Effekt, Eigenmietwert-Effekt [E6], Versicherungs-/Unterhalts-Pauschale), damit der mehrjährige Vergleich stimmt. | High | Offen |
| FR-012 | Pflegeheimkosten aufschlüsseln | Als Privatperson möchte ich die Heimkosten aufgeschlüsselt sehen (Pflegetaxe: Pflegebeitrag nach Plateaus [12 Stufen, OKP], Eigenanteil max. CHF 23.00/Tag, Restfinanzierung; dazu Betreuungs- und Hotellerietaxe), damit sichtbar ist, was der Elternteil selbst trägt; der durch Ergänzungsleistungen gedeckte Anteil richtet sich nach FR-013 (E9). | High | Offen |
| FR-013 | EL-Anspruch berechnen | Als Privatperson möchte ich den EL-Anspruch des Elternteils je Szenario berechnet bekommen (anerkannte Ausgaben: die tatsächlich verrechnete Heim-Tagestaxe — Eigenanteil + Hotellerie-/Betreuungstaxe nach FR-012 — höchstens der kantonale Tageshöchstbetrag je Pflegestufe [Art. 10 Abs. 2 ELG], persönliche Auslagen, Vermögensverzehr, Vermögensschwelle; E9: das selbstbewohnte Haus zählt nicht zum Reinvermögen der Schwelle, solange der Elternteil Eigentümer ist und selbst bewohnt [Art. 9a Abs. 2 ELG], und im Verzehr nur mit dem CHF 112 500 übersteigenden Wert [Art. 11 lit. c ELG]; nach lebzeitiger Übertragung ist der Elternteil nicht mehr Eigentümer — die Transfer-Engine-Ereignisfolge bleibt massgebend; E10: der EL-Anspruch wird je Jahr auf dem laufenden Vermögensstand berechnet), damit ich sehe, wie die Hausübertragung den Anspruch ändert. | High | Offen |
| FR-014 | Beteiligung des Kindes ausweisen | Als Privatperson möchte ich ausgewiesen bekommen, wie die empfangende Person an den Pflegekosten beteiligt wird (rückzahlbare Vorschüsse, Sicherheiten, EL-Rückerstattung durch Erben nach Art. 16a/16b ELG, Sozialhilfe-Rückgriff auf den Nachlass begrenzt, Verwandtenunterstützung nach SKOS-Richtlinien D.4.3), damit der volle Preis je Weg sichtbar wird. | High | Offen |
| FR-015 | Szenarien vergleichen | Als Privatperson möchte ich eine Vergleichstabelle über Erbfall, Schenkung und gemischte Schenkung (Nachlass, Hausgegenwert bei lebzeitiger Übertragung, Steuern, laufende Kosten, Heimkosten, EL-Bezug, Beteiligung des Kindes, Endposition am Prognosezeitraum), damit ich die Wege auf einen Blick vergleichen kann. | High | Offen |
| FR-016 | Annahmen anpassen | Als Privatperson möchte ich zentrale Annahmen anpassen (Pflegestufe, Hotellerietaxe, Prognosejahre, Bemessungssatz), damit ich die Bandbreite der Ergebnisse sehe. | Medium | Offen |
| FR-017 | Quellen zeigen | Als Privatperson möchte ich zu jeder Ergebniszahl die Rechtsgrundlage, die verwendeten Parameter und den Stichtag nachprüfen können: je Wert als Tooltip an der Zelle, zentral alle Quellen auf der Seite Quellen, damit ich das Ergebnis einordnen kann. | High | Offen |
| FR-018 | Disclaimer anzeigen | Als Privatperson möchte ich auf jeder Ergebnisseite den Hinweis sehen, dass der Simulator keine Rechts- und Steuerberatung ersetzt und vereinfachte Kantonsmodelle verwendet, damit ich die Grenzen der Aussagen kenne. | High | Offen |

## 5 Nichtfunktionale Anforderungen

| ID | Titel | Anforderung | Kategorie | Priorität | Status |
|----|-------|--------------|-----------|-----------|--------|
| NFR-001 | Antwortzeit | Nach «Berechnen» liegen alle drei Szenarien inklusive Jahresprognose in unter 2 Sekunden vor. | Performance | High | Offen |
| NFR-002 | Nachvollziehbarkeit | 100 % der angezeigten Ergebniswerte nennen Rechtsgrundlage, Parameterquelle und Stichtag des Kantonsmodells. | Benutzbarkeit | High | Offen |
| NFR-003 | Verständlichkeit | Jeder Fachbegriff der Oberfläche ist auf genau einen Glossareintrag verlinkt (Abdeckung 100 %); das Glossar ist in der Oberfläche erreichbar. | Benutzbarkeit | High | Offen |
| NFR-004 | Datenschutz | Alle Eingaben bleiben auf dem Endgerät: 0 Übertragungen an Dritte, keine dauerhafte Speicherung personenbezogener Daten. | Sicherheit | High | Offen |
| NFR-005 | Wartbarkeit | Ein neuer Kanton wird ohne Codeänderung ergänzt: neue Kantonsdaten-Datei plus ein handgerechneter Beispieltest; bestehende Tests bleiben unverändert gültig. | Wartbarkeit | High | Offen |
| NFR-006 | Modellprüfung | Jede Kombination aus Kanton und Übertragungsweg ist durch mindestens einen handgerechneten Beispieltest abgedeckt (mind. 3 Tests je Kanton). | Zuverlässigkeit | High | Offen |
| NFR-007 | GitHub-Pages-Veröffentlichbarkeit | Die Anwendung besteht aus statischen, per GitHub Pages auslieferbaren Dateien: kein Backend, keine Server-API, 0 Server-Aufrufe; alle Berechnungen laufen client-seitig im Browser. | Portabilität | High | Offen |

## 6 Constraints

| ID | Titel | Constraint | Kategorie | Quelle | Priorität | Status |
|----|-------|------------|-----------|--------|-----------|--------|
| C-001 | Vereinfachte Kantonsmodelle | Der Simulator bildet Recht und Tarife bewusst vereinfacht ab (ein Parametersatz je Kanton, Stichtag); er trifft keine Einzelfallwürdigung. | Business | | High | Offen |
| C-002 | Stichtag Rechtstand | Alle Parameter gelten zu einem benannten Stichtag (initial 01.01.2026); jede Kantonsdaten-Datei nennt je Parameter Quelle und Stichtag. Modellgrenze Eigenmietwert-Abschaffung per 1.1.2029 wird gekennzeichnet. | Regulatory | BSV-Mitteilungen Nr. 497 (2025); ESTV-Dossier (Stand 1.1.2025/2026); KLV (Stand 2024) | High | Offen |
| C-003 | Keine Rechts- und Steuerberatung | Ergebnisse sind als unverbindliche Orientierung gekennzeichnet; Disclaimer nach FR-018 auf jeder Ergebnisseite. | Business | | High | Offen |
| C-004 | Währung und Rundung | Gerechnet wird in CHF mit ungerundeten Zwischenwerten; die Anzeige rundet auf ganze Franken. | Business | | High | Offen |
| C-005 | Sprache | Oberfläche in Deutsch; weitere Sprachen (FR/IT) erst nach V1. | Business | | Medium | Offen |
| C-006 | Betriebsform und Deployment | Rein client-seitige Web-Anwendung ohne Backend und ohne Server-API; Deployment als statische Website auf GitHub Pages (Projektseite); alle Berechnungen laufen lokal im Browser. Die konkrete Technik wählt die Architektur (Stage 2). | Technical | | High | Offen |
| C-007 | Rechtsgrundlagen als Datenbasis | Bundesrecht: BV Art. 12; KVG Art. 25a und KLV Art. 7a/7c (Pflegebeiträge Stand 2024/2026); ELG Art. 9a, 10, 11, 12, 16a, 16b und ELV Art. 12, 21c, 22, 27a (EL-Reform per 1.1.2021); ZGB Art. 470/471 (Rev. per 1.1.2023), 626/627, 522/527, 328/329, 560, 776 ff.; SKOS-Richtlinien D.3.1/D.4.3; OR Art. 239. Kantonales: ESchG BE (Art. 8, 9, 15), HG BE, SHG BE Art. 42/43, StG BE Art. 131; ESchG ZH § 11 (LS 632.1), SHG ZH § 28, NotGebV ZH. | Regulatory | fedlex.admin.ch; belex; zhlex (Stand 1.12.2026) | High | Offen |

## 7 Quellen (Rechtstand)

**Modellgrenze (unnummeriert):** Eigenmietwert entfällt schweizweit per 1.1.2029 (Systemwechsel Wohneigentumsbesteuerung; Bundesbeschluss, Inkraftsetzung per Beschluss des Bundesrates vom 1.4.2026) — kein eigener Artikel. Prognosen über 2028 hinaus sind mit heutigem Recht nicht ohne Weiteres vergleichbar (C-002).

**Bundesverfassung (BV)**

| Referenz | Quelltext | Vollzug |
|----|-----------|---------|
| BV Art. 12 | Recht auf Hilfe in Notlagen: Wer in Not gerät und nicht in der Lage ist, für sich selbst zu sorgen, hat Anspruch auf Hilfe und Betreuung und auf die Mittel, die für ein menschenwürdiges Dasein unerlässlich sind. | Finalprinzip: Die Sozialhilfe darf ausser bei Rechtsmissbrauch nicht wegen Vermögensverzicht verweigert werden (BGE 134 I 65). |

**Bundesgesetz über die Krankenversicherung (KVG) / Verordnung über die Leistungen in der obligatorischen Krankenpflegeversicherung (KLV)**

| Referenz | Quelltext | Vollzug |
|----|-----------|---------|
| KLV Art. 7a Abs. 3 | OKP-Beiträge in 12 Pflegestufen, Plateaus CHF 9.60–115.20/Tag. | BAG-Faktenblätter 2024; Preisüberwacher; BS-Merkblatt 2026. |
| KVG Art. 25a Abs. 5 / KLV Art. 7c | Eigenanteil des Bewohners max. CHF 23.00/Tag (20 % des Höchstbeitrags). | Gedeckelt am Stufenmaximum; Betreuungs- und Hotellerietaxe bleiben voll zulasten des Bewohners. |

**Bundesgesetz über Ergänzungsleistungen zur Alters-, Hinterlassenen- und Invalidenversicherung (ELG) / Vollziehungsverordnung (ELV)**

Verifiziert an der konsolidierten ELG-Ausgabe per 1.1.2026 (SR 831.30; Fedlex `eli/cc/2007/804/20260101`); Vollzugshilfen: BSV-Broschüre (Stand 1.1.2025), BSV-FAQ, WEL (Stand 1.1.2026).

| Referenz | Quelltext | Vollzug |
|----|-----------|---------|
| ELG Art. 9a Abs. 1 | Anspruch nur bei Reinvermögen unterhalb der Schwelle (Einzelperson CHF 100 000); exakt 100 000 → kein Anspruch. | Schwelle wird je Jahr am Stand des Jahresanfangs geprüft (E10). |
| ELG Art. 9a Abs. 2 | Selbstbewohnte Liegenschaft zählt nicht zum Reinvermögen (Eigentum + Selbstbewohnung). | Nach lebzeitiger Übertragung ist der Elternteil nicht mehr Eigentümer; ab Heimeintritt gilt die Liegenschaft als nicht mehr bewohnt. |
| ELG Art. 10 Abs. 2 | Anerkannte Ausgaben: Heim-Tagestaxe, kantonal begrenzbar; persönliche Auslagen (kantonal), KVG-Prämien. | BE: Tagestaxe-Höchstbeträge CHF 180.55–203.55 je Stufe (Heime auf der Pflegeheimliste), übrige Heime CHF 135.–; ZH: max. CHF 268.–/Tag zzgl. Patientenbeteiligung (BSV-Mitteilungen Nr. 497, 2025). |
| ELG Art. 11 Abs. 1 lit. c | Vermögensverzehr 1/15 (Altersrentner 1/10) über Freibetrag CHF 30 000; selbstbewohnte Liegenschaft nur mit dem CHF 112 500 übersteigenden Wert. | Hauswert bleibt stehen, verzehrt wird nur der übersteigende Teil. |
| ELG Art. 11 Abs. 2 | Verzehr im Heim kantonal erhöhbar auf höchstens 1/5. | Obergrenze 1/5 gilt in allen Wegen. |
| ELG Art. 12 Abs. 2 | EL-Anmeldung innert 6 Monaten ab Heimeintritt. | Frist-Hinweis ohne numerische Wirkung. |
| ELG Art. 16a/16b | Seit 1.1.2021: EL-Rückerstattung durch Erben — letzte 10 Jahre, soweit der Nachlass CHF 40 000 übersteigt. | Rechnet auf bezogene Leistungen auf, nicht auf Vermögen. BGer 8C_669/2023 (BGE 151 V 264): Nachlass = Aktivvermögen abzüglich Erbschaftsschulden (bis zum Tod begründet); Erbgangsschulden (z. B. Bestattungskosten) sind nicht abziehbar. |
| ELG Art. 9a Abs. 3 / ELG Art. 11a Abs. 2 / ELV Art. 17e | Schenkungs-Anrechnung: Das verschenkte Haus wird dem Reinvermögen der Schwelle angerechnet; im Schenkungsjahr und am 1. Januar des Folgejahres voll, danach jährlich um CHF 10 000 vermindert. | EL-Stellen prüfen Grundbuch und notariellen Übertragungsvertrag und rechnen Rettungsschenkungen konsequent an; ein vorbehaltenes Wohnrecht wird nicht angerechnet (Art. 12 ELV). |
| ELV Art. 21c / ELV Art. 22 | Drittauszahlung ans Heim; rückzahlbare Vorschüsse der EL-/Fürsorgestelle. | Generisch ohne kantonale Pfandbesonderheiten (E7: «Tarif ASP/SO», «Betragsgutschrift», «Pfandeinbehalt» verworfen bzw. nur generisch). |
| ELV Art. 12 | Mietwert und Einkommen aus Untermiete: Für die Bemessung des Mietwerts der vom Eigentümer oder Nutzniesser bewohnten Wohnung sowie des Einkommens aus Untermiete sind die Grundsätze der direkten kantonalen Steuer im Wohnsitzkanton massgebend; fehlen solche, die der direkten Bundessteuer. | Solange der Elternteil selbst im Haus wohnt, wirkt das Wohnrecht als Mietwert-Einnahme; im Heim entfällt sie. |
| ELV Art. 27a | Bewertung des Nachlasses: Für die Berechnung der Rückforderung rechtmässig bezogener Leistungen ist der Nachlass nach den Grundsätzen der Gesetzgebung über die direkte kantonale Steuer für die Bewertung des Vermögens im Wohnsitzkanton zu bewerten. Massgebend ist das Vermögen am Todestag (Abs. 1). Grundstücke sind zum Verkehrswert einzusetzen (Abs. 2). Die Kantone können anstelle des Verkehrswertes einheitlich den für die interkantonale Steuerausscheidung massgebenden Repartitionswert anwenden (Abs. 3). | BGE 151 V 264 (8C_669/2023): Massgebend ist der Netto-Nachlass am Todestag (Aktiven minus Schulden); Erbgangskosten wie Todesfall- und Bestattungskosten sind nicht abziehbar. Das verschenkte Haus ist nicht Teil des Nachlasses (ZGB Art. 560); die Schenkung wirkt nur über die Anrechnung nach Art. 11a ELG / Art. 17e ELV. |

**Schweizerisches Zivilgesetzbuch (ZGB) / Obligationenrecht (OR)**

| Referenz | Quelltext | Vollzug |
|----|-----------|---------|
| ZGB Art. 470/471 | Pflichtteil (Rev. per 1.1.2023) = Hälfte des gesetzlichen Erbanspruchs (Nachkommen, Ehegatten). | Das Kind ist als Nachkomme pflichtteilsberechtigt. |
| ZGB Art. 626/627 | Lebzeitige Zuwendung ans Kind = Erbvorbezug. | In der V1-Konstellation ohne numerische Wirkung; Hinweis mit Quelle. |
| ZGB Art. 522/527 | Herabsetzung bei Pflichtteilsverletzung. | Schenkungswillen- und Beweislast-Fragen bewusst nicht abgebildet. |
| ZGB Art. 328 | Unterstützungspflicht der Verwandten: Wer in günstigen Verhältnissen lebt, ist verpflichtet, Verwandte in auf- und absteigender Linie zu unterstützen, die ohne diesen Beistand in Not geraten würden; die Unterhaltspflicht der Eltern und des Ehegatten bleibt vorbehalten. | Sozialhilfe-Rückgriff kantonal, meist auf den Pflichtteil begrenzt (SKOS). BGer 5C.186/2006 E. 3.2.3: «günstige Verhältnisse» = nach Einkommen und Vermögen ist eine wohlhabende Lebensführung möglich; der tatsächliche Lebensstil ist unerheblich (BGE 82 II 197). |
| ZGB Art. 329 | Umfang und Geltendmachung: Der Anspruch ist in der Reihenfolge der Erbberechtigung geltend zu machen und geht auf die Leistung, die zum Lebensunterhalt des Bedürftigen erforderlich und den Verhältnissen des Pflichtigen angemessen ist (Abs. 1); kein Anspruch bei Notlage wegen Betreuung eigener Kinder (Abs. 1bis); Herabsetzung bei Unbilligkeit (Abs. 2); Übergang auf das Gemeinwesen (Abs. 3). | Kein gesetzliches Maximum; Höchstgrenze ist das soziale Existenzminimum des Bedürftigen, Untergrenze das betreibungsrechtliche Existenzminimum (BGE 132 III 97). Bei Sozialhilfe tritt das Gemeinwesen in den Anspruch ein (Abs. 3); eine Schenkung an das Kind kann dessen Leistungsfähigkeit erhöhen. |
| ZGB Art. 560 | Mit dem Tod der Person geht ihr Vermögen als Ganzes auf die Erben über. | Der Nachlass umfasst Aktiven und Schulden im Todeszeitpunkt; eine zu Lebzeiten übertragene Liegenschaft gehört nicht mehr dazu (OR Art. 239). |
| ZGB Art. 776 ff. | Wohnrecht: Befugnis, in einem Gebäude oder in einem Teil davon Wohnung zu nehmen; unübertragbar und unvererblich; im Übrigen gelten die Bestimmungen über die Nutzniessung. | Vorbehaltenes Wohnrecht bei lebzeitiger Übertragung; im EL nicht angerechnet (siehe ELG Art. 9a Abs. 3 / ELV Art. 17e; ELV Art. 12). |
| OR Art. 239 | Schenkung: Zuwendung unter Lebenden ohne entsprechende Gegenleistung. | Begriffsbestimmung; die Steuerfolgen regeln die Kantone (ESchG BE, ESchG ZH). |

**Schweizerische Konferenz für Sozialhilfe (SKOS) — Richtlinien und Praxishilfe**

| Referenz | Quelltext | Vollzug |
|----|-----------|---------|
| SKOS-Richtlinien D.3.1 | Grundsätze und Freibeträge, einschliesslich «Verzicht auf Vermögen». | Massgebend ist das tatsächlich verfügbare oder kurzfristig realisierbare Vermögen; ein Vermögensverzicht wird – ausser bei Rechtsmissbrauch – nicht angerechnet (BGE 134 I 65). Richtschnur, nicht Gesetz (BGer 5A_122/2012 E. 3.1); einzelne Kantone rechnen Verzichtsvermögen dennoch an, im Umfang analog Art. 17b–17e ELV (jährlich − CHF 10 000; SKOS-Grundlagenpapier 2026). |
| SKOS-Richtlinien D.4.3 | Praxishilfe «Berechnung der Verwandtenunterstützung» (2021): Verwandtenbeitrag = Hälfte des Überschusses zwischen anrechenbarem Einkommen (inkl. Vermögensverzehr) und dem Budget des Pflichtigen (inkl. Pauschale für gehobene Lebensführung). | Richtschnur, nicht Gesetz (BGer 5A_122/2012 E. 3.1); Richtwerte für günstige Verhältnisse: Einkommen ab CHF 120 000 (Alleinstehende) bzw. 180 000 (Verheiratete), je Kind + CHF 20 400 (CHF 1 700/Monat); Vermögensfreibeträge CHF 250 000/500 000, je Kind + CHF 40 000; Überschuss altersabhängig 1/60 bis 1/20 als Vermögensverzehr. Kantonal unterschiedlich (ZH Sozialhilfehandbuch 17.3, BKSE BE, SHH SO). |

**Bern — Erbschafts- und Schenkungssteuergesetz (ESchG BE, belex 662.1)**

| Referenz | Quelltext | Vollzug |
|----|-----------|---------|
| ESchG BE Art. 9 | Nachkommen steuerfrei. | Steuerbar sind bernische Liegenschaften bzw. Zuwendungen von Personen mit Wohnsitz BE. |
| ESchG BE Art. 8 | Gemischte Schenkung: Steuerbar ist die Differenz Leistung/Gegenleistung; bejaht, wenn die Gegenleistung den amtlichen Wert nicht übersteigt. | TaxInfo BE «Schenkungssteuer», «Aufschub der Grundstückgewinnsteuer bei gemischten Schenkungen – Neue Praxis» (23.7.2026); Grundstückgewinnsteuer: vollständiger Aufschub bei Schenkung, Erbvorbezug und gemischter Schenkung — neue Praxis per Juni 2026 nach BGer 9C_271/2025 vom 22.12.2025 (BGE 152 II 437); der Erwerber übernimmt die latente Steuer. |
| ESchG BE Art. 15 | Grundstücke und Wasserkräfte. | TaxInfo BE zu Art. 8/15. |

**Bern — Handänderungsgesetz (HG BE, belex 215.326.2)**

| Referenz | Quelltext | Vollzug |
|----|-----------|---------|
| HG BE | Handänderungssteuer. | 1.8 % (Käufer); Übertragungen an Nachkommen und Erbgang befreit; Hauptwohnsitzerleichterung: erste CHF 800 000 auf Gesuch steuerfrei. |

Vollzugshilfe (unnummeriert): ESTV Steuermäppchen 2025 — Tarif; Liegenschaftssteuer fakultative Gemeindesteuer, max. 1.5 ‰.

**Zürich — Erbschafts- und Schenkungssteuergesetz (ESchG ZH, LS 632.1)**

| Referenz | Quelltext | Vollzug |
|----|-----------|---------|
| ESchG ZH § 11 | Nachkommen steuerfrei. | Bemessung nach Verkehrswert (per Todestag bzw. Schenkungszeitpunkt); übrige Empfänger: einfache Steuer, Faktor 1–6, Freibeträge (z. B. Eltern CHF 200 000); Gelegenheitsgeschenke bis CHF 5 000 frei (zh.ch-Seite); gemischte Schenkung: steuerbar die nicht gedeckte Differenz, Vermutung ab ca. 25 % (BGE 2C_785/2020, Zürcher Richtschnur); Grundstückgewinnsteuer: kommunal, progressiv, Besitzesdauerermässigung bis 50 % nach 20 Jahren; bei Schenkung, Erbgang und gemischter Schenkung vollständiger Aufschub (nunmehr Bundesrecht, BGer 9C_271/2025 vom 22.12.2025). |

**Zürich — Notariatsgebührenverordnung (NotGebV ZH)**

| Referenz | Quelltext | Vollzug |
|----|-----------|---------|
| NotGebV ZH | Notariats- und Grundbuchgebühren je 1 ‰, min. CHF 100. | Handänderungssteuer abgeschafft per 1.1.2005 (zhlex 631.1, Volksabstimmung 30.11.2003). |

Vollzugshilfen (unnummeriert): ESTV Liegenschaftssteuer-Dossier — ZH: keine Liegenschaftssteuer; ZH Liegenschaftenneubewertung 2026 (Weisung 2026) aktualisiert die Steuerwerte.

**Bern — Sozialhilfegesetz (SHG BE, belex 860.1)**

| Referenz | Quelltext | Vollzug |
|----|-----------|---------|
| SHG BE Art. 42 | Rückerstattung aus dem Nachlass: Die Erben erstatten die von der verstorbenen Person bezogene wirtschaftliche Hilfe aus dem Nachlass zurück; die persönlichen Verhältnisse der Erben und ihre Beziehung zur verstorbenen Person sind angemessen zu berücksichtigen (Abs. 2). | Rückerstattung aus dem Nachlass (BGer 8C_254/2011 E. 7.1); Befreiung nach Art. 40a SHG BE; Verzicht nach Art. 43 SHG BE. |
| SHG BE Art. 43 | Verzicht auf die Rückerstattung in Härtefällen: Auf Gesuch hin kann ganz oder teilweise auf die Rückerstattung verzichtet werden, wenn sie aufgrund der gesamten Umstände oder der finanziellen oder persönlichen Verhältnisse der betroffenen Person unbillig oder unverhältnismässig wäre. | Verzicht ganz oder teilweise auf Gesuch; die früheren Befreiungstatbestände (Unmündigkeit, Erstausbildung) stehen in Art. 40a Abs. 1 lit. a SHG BE. |

**Zürich — Sozialhilfegesetz (SHG ZH, LS 851.1)**

| Referenz | Quelltext | Vollzug |
|----|-----------|---------|
| SHG ZH § 28 | Rückerstattung aus dem Nachlass: Anspruch der Sozialbehörde gegenüber dem Nachlass; die Verhältnisse der Erben sind angemessen zu berücksichtigen (Abs. 2). | Leistungen der letzten 15 Jahre (§ 30 SHG ZH); SKOS-Richtlinien als Vollzugshilfe. |
