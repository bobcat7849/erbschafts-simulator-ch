# Design — Erbschafts-Simulator CH

> **Status:** Solution-Design vom 16.12.2026 (Solution-Architect, Stage 2). Verbindliche Quelle: [`docs/requirements.md`](requirements.md) (Commit `17be351`), Glossar (Single Source of Truth): [`docs/glossary.md`](glossary.md), Ursprung und Entscheidungsprotokoll: [bobcat7849/home#2](https://github.com/bobcat7849/home/issues/2). Bei Widerspruch gilt requirements.md; dieses Design entscheidet nur, was die Anforderungen offen lassen — Technik (C-006), Schichten, Datenstrukturen, Daten-Eigentum, Ereignisfolge, Testgerüst — und wiederholt keine Anforderung.

## 1 Architekturübersicht

Statische, rein client-seitige Website (NFR-007, C-006, E8). Zwei Laufzeitumgebungen, ein geteilter Kern:

```
Browser (GitHub Pages, Projektseite /erbschafts-simulator-ch/)
   public/index.html — Eingabeformular, «Berechnen», Ergebnisse
      ├─ src/main.js          Orchestrierung: Eingabe → Engines → Render
      ├─ src/engines/*.js     Rechenkerne, DOM-frei (in Node testbar)
      ├─ src/kantone.js       Lädt Kantonsmodelle (data/kantone/*.json), cached sie
      └─ data/kantone/*.json, data/bund.json   Parameter mit Quelle + Stand

Node (Entwicklung, CI)
   tests/*.test.js — importiert die Engines direkt (require/import ohne Browser),
   node --test tests/*.test.js (Glob-Form; Verzeichnis-Argument bricht ab, Fleet-Impediment)
   node scripts/generate-glossar.mjs (Glossar aus docs/glossary.md erzeugen; --check prüft auf Aktualität)
```

Datenfluss: Formular → Eingabe-Objekt (`src/eingabe.js`, validiert) → Engines berechnen je Übertragungsweg eine Jahresreihe (Ereignisfolge nach FR-004/E4) → UI rendert die Übersichtstabelle und je Kennzahl einen Abschnitt in deren Reihenfolge (FR-015). Jeder Ergebniswert trägt seine Provenance (Rechtsgrundlage, Parameter, Stichtag) strukturiert mit — je Wert als Tooltip an der Tabellenzelle, zentral sind alle Quellen auf der Seite Quellen ausgewiesen (FR-017, NFR-002).

## 2 Technologieentscheid (entscheidet C-006)

**Vanilla ES-Module, kein Build-Schritt, null Abhängigkeiten** (kein npm-Manifest, nichts zu pinnen). Tests mit dem in Node eingebauten `node --test` (lokal Node 24.22.2 verifiziert).

Begründung gegen die GitHub-Pages/CI-Constraints:

- **Pages liefert den Checkout 1:1** (NFR-007): der Workflow lädt `public/` als Artefakt — kein Bundler, keine Base-Path-Konfiguration, kein Build-Schritt in der CI; die zwei aus `docs/glossary.md` generierten Dateien sind eingecheckt und werden per Test gegen die Quelle geprüft. Relative Datenlade-URLs via `import.meta.url` funktionieren auf der Projektseite ohne jede Pfadkonfiguration.
- **CI minimal und registry-frei:** `node --test` + Pages-Aktionen; keine `node_modules`, kein Cache, kein `npm ci` — weniger Fehlerflächen genau dort, wo die Fleet-Impediments liegen (Pages-Enablement, Push-Trigger).
- **Fleet-Prior-Art:** ahv-simulation fährt dasselbe Muster (DOM-freier Kern, `node --test`, null Abhängigkeiten) offline-fähig in der Agent-Umgebung.

**Akzeptierter Trade-off:** kein statisches Typsystem. Milderung: Struktur-Validator für alle Kantons- und Bund-Dateien als Test-Gate (C-002), schmale pure-function-Schnittstellen, handgerechnete Beispieltests (NFR-006).

**Verworfen:** TypeScript+Vite — Build-Schritt, Registry-Zugang in CI und lokal, Base-Path-Bau, `node_modules`; kein funktionaler Gewinn bei diesem Umfang. Verworfen: committetes Einzel-HTML wie ahv-simulation — hier sind Kantonsdaten und Glossar eigene Dateien; NFR-005 verlangt «neue Kantonsdaten-Datei ohne Codeänderung», nicht einen Codepatch in einer Monodatei.

## 3 Modulstruktur

| Pfad | Rolle | Anforderungen |
|---|---|---|
| `public/index.html` | Eingabeformular + Ergebnisbereich, Deutsch | FR-001–007, FR-015–018, C-005 |
| `public/glossar.html` | Glossar mit Ankern (generiert aus `docs/glossary.md`, nicht von Hand bearbeiten) | NFR-003 |
| `public/src/ui/glossar-daten.js` | Generierte Glossar-Daten: Begriffe, Anker, Definitionen, Varianten (Quelle: `docs/glossary.md`) | NFR-003 |
| `public/quellen.html` | Quellen nach Referenz (Tabellen Referenz/Quelltext/Vollzug), eigene Seite; Navigation Simulator/Glossar/Quellen | FR-017, NFR-002 |
| `public/anwendung.css` | Stile | — |
| `public/src/main.js` | Orchestrierung (Berechnen-Knopf, Kantonswechsel, Render) | FR-015, NFR-001 |
| `public/src/eingabe.js` | Eingabe-Datenmodell, Validierung, Plausibilitätshinweise | FR-001–007, FR-016, E5, C-004 |
| `public/src/kantone.js` | Kantonsmanifest lesen, Modelle laden (Browser: fetch; Cache), `validiereKantonsmodell` | FR-002, FR-017, NFR-005 |
| `public/src/engines/transfer.js` | Erb-/Schenkungssteuer, gemischte Schenkung, Handänderungssteuer, Grundstückgewinnsteuer-Aufschub | FR-008, FR-009, FR-010 |
| `public/src/engines/laufende-kosten.js` | Liegenschaftssteuer, Vermögenssteuer-Effekt, Eigenmietwert-Effekt, Unterhalts-/Versicherungspauschale je Jahr und Eigentümer | FR-011, E6 |
| `public/src/engines/pflegeheim.js` | Heimkosten-Aufschlüsselung je Pflegestufe (OKP-Plateau, Eigenanteil, Restfinanzierung, Betreuung/Hotellerie) | FR-012, E7 |
| `public/src/engines/el.js` | EL-Anspruch je Jahr (anerkannte Ausgaben, Renten, Vermögensverzehr, Vermögensschwelle, dynamischer Vermögensverzehr/Selbstdefizit/Restdefizit E10) | FR-013, E10 |
| `public/src/engines/beteiligung.js` | Beteiligung des Kindes (rückzahlbare Vorschüsse, EL-Rückerstattung durch Erben, Sozialhilfe-Rückgriff auf den Nachlass begrenzt, Verwandtenunterstützung nach SKOS D.4.3, Sozialhilfe-Restbedarf, Hinweise) | FR-014, E7, E12 |
| `public/src/engines/prognose.js` | Ereignisfolge, Jahresreihe ab Heimeintritt bis zum Todesjahr (E11), Szenarienvergleich | FR-004, FR-015, E4, E10, E11 |
| `public/src/ui/ergebnisse.js` | Übersichtstabelle + Endposition | FR-015, C-004 |
| `public/src/ui/abschnitt-<bereich>.js` | Detail-Abschnitt je Engine-Ergebnis (transfer, laufende-kosten, pflegeheim, beteiligung) | FR-008–014 |
| `public/src/ui/terminologie.js` | Terminologie-Funktionen (Glossar-Links, Tooltips, Anker) auf generierten Glossar-Daten | NFR-003 |
| `public/src/ui/quellen-referenzen.js` | Quelltext und Vollzug je Quellen-Eintrag (Tooltips an Quellenreferenzen) | FR-017, NFR-002 |
| `scripts/generate-glossar.mjs` | Generator: `docs/glossary.md` → `public/glossar.html` und `public/src/ui/glossar-daten.js` (`--check` für Tests) | NFR-003 |
| `public/data/kantone/index.json` | Manifest der Kantonsmodelle | NFR-005 |
| `public/data/kantone/be.json`, `zh.json` | Kantonsmodelle, je Parameter `quelle` + `stand` | C-001, C-002, C-007 |
| `public/data/bund.json` | Bundesparameter (E7): OKP-Plateaus, Eigenanteil-Deckel, EL-Konstanten, Eigenmietwert-Ende | C-002, C-007 |
| `tests/*.test.js` | node:test-Suite | NFR-004, NFR-006, NFR-007 |
| `.github/workflows/pages.yml` | CI + Pages-Deploy | E8, NFR-007 |

**Grundsätze:** Engines sind reine Funktionen ohne DOM — die Ausführung in Node ist selbst der Nachweis. Die UI-Schale kennt die Engines nur über deren Exporte. Rundung (C-004) passiert ausschliesslich in der Anzeige; Engines rechnen ungerundet in CHF. Kantonsmodell-Validierung hat genau einen Eigentümer (`kantone.js`), den Tests und App gleichermaßen nutzen.

## 4 Datenmodell

### 4.1 Eingabe-Datenmodell (`eingabe.js`)

Ein Formular liefert die Eingaben; alle drei Wege werden aus denselben Eingaben abgeleitet (FR-015). Das Formular wählt keinen Übertragungsweg: Gegenleistung und Wohnrecht sind immer sichtbar, `weg` setzt der Vergleich je Szenario.

```js
{
  kanton: "BE" | "ZH",
  liegenschaft: { verkehrswertChf, steuerwertChf, hypothekChf },          // FR-001
  weg: "erbfall" | "schenkung" | "gemischte-schenkung",                   // FR-003 (je Szenario)
  uebertragung: { jahr, gegenleistungChf },                              // FR-004 (Schenkung/gemischte Schenkung)
  heimEintritt: { jahr },                                                 // FR-004
  erbfall: { jahr },                                                      // E11: abgeleitet heimEintritt.jahr + annahmen.prognosejahre − 1; kein Formularfeld, readonly Anzeige
  konstellation: { beziehung: "direktes-kind", zivilstand: "verwitwet" }, // FR-005, E2
  finanz: { ahvIvRenteChfJahr, pkRenteChfJahr, uebrigesReinvermoegenChf },// FR-006, E5; uebrigesReinvermoegenChf = Startstand bei Heimeintritt (E10)
  kind: { einkommenChfJahr, vermoegenChf, alter,
          haushalt: "alleinstehend" | "verheiratet",
          kinderImHaushalt },                                            // FR-006, E12
  nutzung: { form: "selbstbewohnt",
             wohnrecht: "keins" | "wohnrecht" },                    // FR-007, E3
  annahmen: { pflegestufe: 1..12, hotellerieBetreuungChfTag,
             prognosejahre, bemessungssatzModus: "kanton" }            // FR-016, E4
}
```

Validierung blockt nur Unbrauchbares (Werte ≤ 0, Pflegestufe ausserhalb 1–12, fehlende Jahre); Unplausibles (z. B. Steuerwert > Verkehrswert, AHV-Rente über Plausibilitätsgrenze, Gegenleistung ≥ massgebender Wert) zeigt einen Hinweis ohne Block (E5). `konstellation` und `nutzung.form` sind in V1 fix (E2/E3) und werden als Felder angezeigt, nicht gewählt.

### 4.2 Kantonsmodell (JSON, je Parameter `quelle` + `stand`)

Struktur je Kanton (BE ausgeliefert, ZH analog):

```json
{
  "kanton": "BE", "name": "Bern",
  "modellVersion": "2026-12-16", "stichtag": "2026-01-01",
  "parameter": {
    "erbSchenkungsSteuer": { "nachkommenBefreit": true,
      "quelle": "Art. 9 ESchG BE (belex 662.1)", "stand": "2026-12-16" },
    "gemischteSchenkung": { "bemessung": "differenz-amtlicher-wert",
      "vermutungProzent": 25,
      "quelle": "TaxInfo BE zu Art. 8/15 ESchG", "stand": "2026-12-16" },
    "handaenderungssteuer": { "satzProzent": 1.8, "nachkommenBefreit": true,
      "quelle": "HG BE (belex 215.326.2)", "stand": "2026-12-16" },
    "grundstueckgewinnsteuer": { "aufschub": "vollstaendig",
      "quelle": "BGer 9C_271/2025 (BGE 152 II 437); TaxInfo BE 23.7.2026", "stand": "2026-12" },
    "liegenschaftssteuer": { "status": "fakultativ-gemeinde", "maxPromille": 1.5,
      "annahmePromille": null,
      "quelle": "ESTV Steuermäppchen 2025", "stand": "2026-12-16" },
    "elTagestaxeHoechstbetrag": { "art": "je-pflegestufe",
      "werte": [ /* 12 Werte 180.55–203.55 */ ],
      "quelle": "BSV-Mitteilungen Nr. 497 (2025)", "stand": "2025" },
    "vermoegensverzehrImHeim": { "faktor": "1/5",
      "quelle": "Art. 11 ELG (Obergrenze im Heim)", "stand": "2026-12-16" },
    "vermoegenssteuerGrenzsatz": { "promille": null,
      "quelle": null, "stand": null }
  }
}
```

ZH-Abweichungen gemäss requirements.md §3.2: `bemessung: "differenz-verkehrswert"` mit `vermutungProzent: 25` (BGE 2C_785/2020), `handaenderungssteuer: { erhoben: false, gebuehrenPromille: 1 }` (Notariats-/Grundbuchgebühren), `liegenschaftssteuer: { status: "keine" }`, `elTagestaxeHoechstbetrag: { art: "fix", wert: 268 }`, `vermoegenssteuerGrenzsatz` analog offen.

**Null-Werte = bei Implementierung mit Quelle zu verankern.** Requirements §3.2 beziffert nicht alle Parameter; Struktur ist hier festgelegt, Werte sind mit Quelle und Stichtag im jeweiligen Ticket zu verankern (C-002) — keine Zahl ohne Quelle. Betroffen (je Ticket benannt): `annahmePromelle` BE, `vermoegenssteuerGrenzsatz` BE/ZH, `persoenlicheAuslagen` BE/ZH, KVG-Prämien-Default, Eigenmietwert-Prozentsatz, Unterhalts-/Versicherungspauschale, anerkannte-Pflegekosten-Faktor (Bund). Wo keine amtliche Zahl existiert, wird der Parameter als dokumentierte Modellannahme markiert (`annahme: true`, mit Begründung im `quelle`-Feld) — C-001.

### 4.3 Bundesparameter (`bund.json`, E7)

OKP-Plateaus als 12-Werte-Array (CHF 9.60–115.20/Tag, Art. 7a Abs. 3 KLV), `eigenanteilMaxChfTag: 23.00` (Art. 25a Abs. 5 KVG, Art. 7c KLV), EL-Freibetrag CHF 30 000 (E2: Einzelperson), Vermögensschwelle CHF 100 000 (Art. 9a ELG), Vermögensverzehr-Obergrenze 1/5 jährlich (Art. 11 ELG), Liegenschafts-Freibetrag im Verzehr CHF 112 500 (`elLiegenschaftFreibetragChf`, Art. 11 Abs. 1 lit. c ELG, SR 831.30; Fedlex `eli/cc/2007/804/20260101`, Stand 1.1.2026), selbstbewohnte eigene Liegenschaft zählt nicht zum Reinvermögen der Schwelle (Art. 9a Abs. 2 ELG, gleiche Quelle), EL-Rückerstattung `{ jahre: 10, nachlassFreibetragChf: 40000 }` (Art. 16a/16b ELG), `eigenmietwertEnde: "2029-01-01"` (Modellgrenze, C-002), KVG-Prämien-Default (offen, mit Quelle zu verankern), anerkannte-Pflegekosten-Faktor (offen, siehe §8).

## 5 Ereignisfolge und Prognose (FR-004, E4)

Referenzpunkt ist der Pflegeheim-Eintritt (Jahr; Jahresraster genügt, E4). Die Reihe läuft `annahmen.prognosejahre` Jahre ab Heimeintritt.

- **Selbstbewohnte Liegenschaft (E9)**: Solange der Elternteil Eigentümer und Bewohner ist, zählt das Haus nicht zum Reinvermögen der Vermögensschwelle (Art. 9a Abs. 2 ELG; die Hypothek darauf bleibt bei der Schwelle ausser Acht, Art. 2 Abs. 1 ELV) und im Vermögensverzehr nur mit dem CHF 112 500 übersteigenden Netto-Wert (Art. 11 Abs. 1 lit. c ELG; beide SR 831.30, Fedlex `eli/cc/2007/804/20260101`, Stand 1.1.2026). Ab dem Heimeintrittsjahr gilt das Haus im Jahresraster als nicht mehr bewohnt und zählt netto nach Hypothek voll (Modellannahme, C-001). Nach Übertragung ist der Elternteil nicht mehr Eigentümer — das Haus zählt gar nicht.
- **Übertragung vor Heimeintritt** (Schenkung/gemischte Schenkung): ab Übertragung zählt das Haus weder zur EL-Vermögensschwelle noch zum Verzehr (kein Eigentum, E9); das Kind trägt ab Übertragungsjahr die laufenden Kosten (E6). Der verschenkte Netto-Wert (Verkehrswert − Hypothek − Gegenleistung) wird zum Reinvermögen der Schwelle angerechnet (Art. 9a Abs. 3 i.V.m. Art. 11a Abs. 2 ELG, Art. 17e ELV): im Schenkungsjahr und am 1. Januar des Folgejahres voll, danach jährlich um 10 000 vermindert, ohne zeitliches Limit (Nutzerentscheidung) — das angerechnete Vermögen entspricht anfangs exakt dem Haus netto und fällt danach um 10 000/Jahr. Das vorbehaltene Wohnrecht wird **nicht** zum Vermögen angerechnet (Nutzerentscheidung auf Praxisbasis: unveräusserlich und nicht verwertbar; solange selbst bewohnt wirkt es als Mietwert-Einnahme, Art. 12 ELV) und wirkt im Modell nur auf die Zuordnung der laufenden Kosten. Der Niessbrauch ist bewusst abgegrenzt und nicht Teil des Modells (Nutzerentscheidung).
- **Übertragung nach Heimeintritt**: das Haus zählt bei Heimeintritt als nun unbewohntes Eigentum netto voll zum Vermögen (E9); jede spätere Übertragung verändert EL-Anspruch und Nachlass innerhalb der Reihe.
- **Erbfall (E11)**: Der Tod liegt am Ende des Prognosefensters (`erbfall.jahr = heimEintritt.jahr + annahmen.prognosejahre − 1`) in allen Übertragungswegen gleich. Die Bewohner-Reihe (Heimkosten, EL) endet im Todesjahr; im Todesjahr selbst werden Nachlass und EL-Rückerstattung je Weg fällig (FR-014).
- **Dynamischer Vermögensverzehr (E10)**: Je Jahr gilt die Reihenfolge Stand des Jahresanfangs → Gate an der Vermögensschwelle (mit der Liegenschaft je Eigentümer-/Bewohnungszustand nach E9) → Verzehr im EL-Jahr bzw. Selbstdefizit (Heimkosten inkl. persönlicher Auslagen und KVG-Prämie abzüglich Renten) ohne EL-Anspruch → Stand des Jahresendes. Der flüssige Vermögensstand beginnt bei `finanz.uebrigesReinvermoegenChf`. Das Todesjahr ist kein Heimjahr; Randfall `prognosejahre = 1`: nur die Todesjahr-Zeile. **D5 (Nutzerentscheidung): reicht das flüssige Vermögen für die ungedeckten Heimkosten nicht, wird die unbewohnte Liegenschaft verwertet** (Verkauf zum Verkehrswert netto, Kennzeichnung `liegenschaft-verwertet`; nur in der Selbstzahlphase, im EL-Jahr deckt EL die laufenden Kosten) — der Erlös zahlt die Heimkosten weiter, das Vermögen nimmt ab; unterschreitet es die Schwelle, greift EL mit Vermögensverzehr. Der Nachlass zählt nur den verbleibenden Liegenschaftswert (`liegenschaftswertChf` an die Beteiligung). **Annahme (Nutzerentscheidung, ersetzt D6): der Vermögensstand fällt höchstens auf 0 (Floor 0)** — reicht das Vermögen (flüssig und verwertet) nicht, wird der ungedeckte Teil des Selbstdefizits (`restdefizit`) von Verwandtenunterstützung und Sozialhilfe getragen; Sozialhilfe = Selbstdefizit − Verwandtenunterstützung (im Jahr des Vermögensverbrauchs abzüglich des verbrauchten Vermögens), Kennzeichnung `sozialhilfe`. Im EL-Jahr deckt EL die laufenden Kosten; der Verzehr wird auf den Stand begrenzt. Der Nachlass wird nicht negativ.
- **Wohnrecht (E3)**: bei lebzeitiger Übertragung mit Vorbehalt verbleibt der steuerliche Eigenmietwert-/Abzugseffekt beim Elternteil (dokumentierte Vereinfachung; Kantonsmodell regelt Details, C-001). Abgegrenzt: der Niessbrauch (Art. 745 ff. ZGB, Nutzung und Erträge) ist nicht Teil des Modells.
- **Verwandtenunterstützung (E12)**: subsidiär nur bei Bedarf des Elternteils — Vermögen des Elternteils null (Vermögensstand und Liegenschaft aufgebraucht) und Selbstdefizit > 0; der Beitrag ist auf das Restdefizit (ungedeckter Teil des Selbstdefizits nach Verbrauch des Vermögens) gedeckelt. Höchstens ½ × (steuerbares Einkommen des Kindes + Vermögensverzehr − Pauschale für gehobene Lebensführung) nach SKOS-Richtlinien D.4.3; Parameter in `bund.json` (`verwandtenunterstuetzung`). Das verschenkte Haus zählt ab Übertragung zum Vermögen des Kindes (netto; bei gemischter Schenkung abzüglich Gegenleistung) und damit zum Vermögensverzehr nach Altersquote (1/60 bis 1/20). Die Summe über die Heimjahre fliesst in die Beteiligung des Kindes ein. Den Rest des Restdefizits trägt die Sozialhilfe (Annahme; E10).
- **Strukturbruch Eigenmietwert**: ab 1.1.2029 ist der Eigenmietwert-Effekt 0 und die Zeile in der Reihe gekennzeichnet (Modellgrenze nach requirements §3.1).
- **EL-Anmeldung innert 6 Monaten** (Art. 12 Abs. 2 ELG) wird im Jahresraster vereinfacht: EL-Bezug ab Eintrittsjahr; Hinweis genügt (dokumentierte Modellannahme, C-001).

`prognose.js` ist der einzige Eigentümer dieser Ereignisfolge; die Fach-Engines sind zustandslos je Jahr.

## 6 UI

Eine Seite mit schlanker Seitennavigation (Simulator, Glossar, Quellen): Formular links, Ergebnisbereich darunter. Nach «Berechnen» (NFR-001: alle drei Wege inkl. Jahresprognose in unter 2 s — trivial erfüllt, da nach dem einmaligen Laden der Kantonsmodelle keine Netzaktivität mehr nötig ist; die Modelle werden nach erstem Laden gecacht): die Übersichtstabelle (nummerierte Zeilen: 1 Nachlass, 2 Hausgegenwert bei lebzeitiger Übertragung, 3 Einmalige Steuern/Abgaben, 4 Laufende Kosten Liegenschaft, 5 Heimkosten kumuliert, 6 EL-Bezug kumuliert, 7 Beteiligung des Kindes, 8 Endposition am Prognosezeitraum — FR-015), darunter die Abschnitte in derselben Reihenfolge mit der Kennzahl-Nummer im Titel: Nachlass (1; Wert je Weg-Gruppe mit Berechnung), Transfer (2, 3; Zeile je Position, Spalte je Weg), Laufende Kosten Liegenschaft (4; datengesteuert Einzeiler, wenn Wert und Kennzeichnung in allen Jahren gleich sind, sonst Jahrestabelle), Pflegeheim (5), die Tabelle «Ergänzungsleistungen und Verwandtenunterstützung je Jahr» über alle Wege (6; Zeile je Jahr, weg-abhängige Kennzahlen als Spalten je Weg-Gruppe — immer je Weg-Gruppe, auch bei identischen Werten, Nutzerentscheidung) und die Beteiligungstabelle (7; Zeile je Position, Spalte je Weg-Gruppe). Die Tabelle zeigt zusätzlich den Vermögensstand Elternteil (Jahresanfang/-ende), das Vermögen EL (Elternteil), das Selbstdefizit (E10), die Verwandtenunterstützung je Jahr (E12) und die Sozialhilfe (Annahme). Fachbegriffe werden von `terminologie.js` auf `glossar.html#anker` verlinkt (NFR-003); die Zeilenköpfe der Übersichtstabelle tragen je Kennzahl die Formel aller Wege als Tooltip, die ausführliche Berechnung steht als Zeile im jeweiligen Abschnitt (nur die Endposition-Formel steht unter der Übersichtstabelle — FR-017); der Disclaimer (FR-018, C-003) steht fix sichtbar im Ergebnisbereich; Anzeige rundet auf ganze Franken (C-004). Ausgaben bleiben auf dem Gerät (NFR-004): automatische Netzaufrufe sind nur same-origin fetches der JSON-Dateien und das zentrale same-origin Feedback-Skript `/feedback.js` (Tally-Formular erst auf Klick); ein Artefakt-Test scannt `public/` auf externe URLs.

## 7 CI und Deployment (E8, NFR-007)

```yaml
name: pages
on:
  push: { branches: [main] }
  workflow_dispatch: {}          # Fleet-Fallstrick pages-workflow-no-push-trigger
permissions: { contents: read, pages: write, id-token: write }
concurrency: { group: pages, cancel-in-progress: true }
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 24 }
      - run: node --test tests/*.test.js     # Glob-Form (Fleet-Impediment node-test-directory-arg)
      - uses: actions/configure-pages@v5
        with: { enablement: true }           # Fleet-Fallstrick new-repo-pages-not-enabled
      - uses: actions/upload-pages-artifact@v3
        with: { path: public }
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment: { name: github-pages }
    steps:
      - uses: actions/deploy-pages@v4
```

Zwei bekannte Fallstricke sind abgedeckt (Fleet-Ledger):

1. **Pages ist auf diesem Repo noch nicht aktiviert** (verifiziert 16.12.2026: `GET /repos/bobcat7849/erbschafts-simulator-ch/pages` → 404). `enablement: true` auf `actions/configure-pages` aktiviert Pages mit `build_type=workflow` beim ersten Lauf. Fallback, falls der Workflow vor der Aktivierung scheitert: `gh api -X POST repos/bobcat7849/erbschafts-simulator-ch/pages -f build_type=workflow`, dann `gh workflow run pages.yml`.
2. **Push-Trigger sind unzuverlässig** (bund-finanzfluss-Zwischenfall). Deshalb: `workflow_dispatch` eingebaut plus Runbook: nach jedem Push auf `main` prüfen, dass `gh run list -R bobcat7849/erbschafts-simulator-ch --workflow pages.yml --limit 3` einen Run mit dem gepushten headSha zeigt; fehlt er, manuell `gh workflow run pages.yml -R bobcat7849/erbschafts-simulator-ch` auslösen und den Run beobachten. Nach dem ersten Deploy: Seite unter `https://bobcat7849.github.io/erbschafts-simulator-ch/` prüfen.

Zusätzlich bei ausbleibenden Runs prüfen, ob der Workflow überhaupt aktiviert ist: `gh api -X PUT repos/bobcat7849/erbschafts-simulator-ch/actions/workflows/pages.yml/enable`. Deploy-Ziel ist die Projektseite (E8); `public/` als Artefakt-Pfad hält Spec- und App-Dateien getrennt (nur die App wird veröffentlicht).

## 8 Testgerüst (Ausarbeitung obliegt Stage 3, Label `ready-for-qa`)

Zwei Testarten plus Pins:

- **Verhaltenstests:** Engines mit eingebetteten Fixture-Kantonsmodellen (in der Testdatei, nicht aus `public/data/`) — prüfen Rechenverhalten, immun gegen Rechtstands-Aktualisierungen; fahren gegen die reine Funktion, nicht gegen ausgelieferte Daten.
- **Kantonsdatei-Gate:** `validiereKantonsmodell` läuft über alle ausgelieferten Kantons- und Bund-Dateien und prüft Struktur (je Parameter `quelle` + `stand`, Aufzählungen, 12-Stufen-Arrays, keine Null-Werte mehr) — das Gate prüft das Verdikt des Validators, nicht einzelne Werte (DoR).
- **Rechtstand-Pins (NFR-006):** handgerechnete Beispiele je Kanton × Übertragungsweg laufen gegen die ausgelieferten Modelle und pinnen das Ergebnis. Bewusste Ausnahme von der Regel «keine shipped-data assertions», zweifach begründet: NFR-006 verlangt Kantonsabdeckung mit handgerechneten Beispielen, und die Pins machen eine Stichtag-Aktualisierung sichtbar rot, statt still vorbeizuziehen (C-002). Beim Modell-Update werden genau diese Tests neu hergeleitet.

Keine Browser-Automatisierung in V1 (Prior-Art ahv-simulation): die DOM-Schale ist dünn, Struktur und Engines sind in Node geprüft; reine DOM-Fehler bleiben der manuellen Abnahme. Restrisiko dokumentiert; Stage 3 kann eine Playwright-Smoke-Prüfung ergänzen (Fleet-Ledger: `PLAYWRIGHT_NODEJS_PATH=/usr/bin/node` nötig).

## 9 Umsetzung: Tickets

Vertikale Scheiben, jede in einem frischen Kontextfenster umsetzbar; Nummern `[#2.k]`, Parent [bobcat7849/home#2](https://github.com/bobcat7849/home/issues/2). Tickets leben als Issues im Produkt-Repo (Label `ready-for-qa` + Status Ready; `blocked` markiert Abhängigkeiten):

| Ticket | Scheibe | Blockiert von | FR/NFR |
|---|---|---|---|
| #2.1 | Walking Skeleton: App-Hülle, Test-Harness, Pages-Deploy | — | C-006, E8, NFR-003 (Glossar-Seite), NFR-004/007, FR-018 (Disclaimer-Baustein) |
| #2.2 | Eingabe-Datenmodell und Formular | #2.1 | FR-001–007, FR-016, E5, C-004/005 |
| #2.3 | Kantonsmodelle BE/ZH und Bundesparameter (Daten, Loader, Validator) | #2.1 | FR-002, FR-017 (Datenbasis), C-001/002/007, NFR-005 |
| #2.4 | Transfer-Engine | #2.2, #2.3 | FR-008–010, NFR-006 |
| #2.5 | Laufende-Kosten-Engine | #2.2, #2.3 | FR-011, E6, C-002, NFR-006 |
| #2.6 | Pflegeheim- und EL-Engine | #2.2, #2.3 | FR-012, FR-013, E7, NFR-006 |
| #2.7 | Beteiligung des Kindes und Erbfall-Mechanismen | #2.6 | FR-014, E7, NFR-006 |
| #2.8 | Vergleichsansicht und Jahresprognose | #2.4–#2.7 | FR-004 (Ereignisfolge), FR-015, FR-016 (Prognosejahre), E4, NFR-001 |
| #2.9 | Nachvollziehbarkeit: Quellen je Zahl, Glossar-Verlinkung, Disclaimer | #2.8 | FR-017, FR-018, NFR-002/003, C-003 |

## 10 Risiken und bewusste Grenzen

- **Nicht bezifferte Parameter** (§4.2): Struktur festgelegt, Werte bei Implementierung mit Quelle zu verankern; keine erfundenen Zahlen im Design. Wo nur Bandbreiten existieren (z. B. Liegenschaftssteuer BE fakultativ), trägt das Modell eine dokumentierte Annahme.
- **Anerkannte Pflegekosten generisch (E7):** OKP-Beitrag und Eigenanteil-Deckel sind bundesrechtlich fix; die absolute Höhe der anerkannten Pflegekosten ist Heim-spezifisch. Modellannahme: anerkannte Pflegekosten = Faktor × OKP-Beitrag der Stufe (Faktor in `bund.json`, mit Begründung: Eigenanteil = 20 %-Struktur nach KVG, am Stufenmaximum deckelt auf CHF 23.00). Der Faktor ist als Modellannahme markiert (C-001) und im UI als solche ausgewiesen.
- **Gegenleistung ≥ massgebender Wert** (gemischte Schenkung ohne Schenkungsanteil): Hinweis, Berechnung mit Differenz 0; der Weg wird als entgeltlicher Erwerb ausgewiesen (BE: Handänderungssteuer fällig; Grundstückgewinnsteuer im Vollen Verkauf ausserhalb V1-Kern → Hinweis). Bewusste Grenze: kein vollständiges Kauf-Szenario (nicht gefordert).
- **Erbvorbezug** (Art. 626/627 ZGB): in der V1-Konstellation (verwitwet, einziges Kind, E2) ohne numerische Wirkung auf die Erbteilung; wird im Schenkungs-/gemischten Weg als Hinweis mit Quelle ausgewiesen, nicht gerechnet.
- **Gemeinde-/Kirchensteuer-Splits pauschal** (requirements §3.3): Kantonsmodell trägt Pauschalsätze; kein Gemeinde-Split in V1.
- **Vermögenssteuer-Effekt** als Grenzsatz-Modell (progressive Tarife vereinfacht, C-001); der Effekt, nicht der absolute Steuerbetrag, ist die Vergleichsgrösse (E6).
