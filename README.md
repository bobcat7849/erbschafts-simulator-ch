# Erbschafts-Simulator CH

Vergleicht, wie ein Haus in der Schweiz auf ein Kind übertragen wird — **Erbfall, Schenkung, gemischte Schenkung** — inklusive Steuern, laufender Kosten und der Beteiligung der empfangenden Person an den Pflegeheimkosten. Version 1: Kantone **Bern** und **Zürich**.

- Requirements-Katalog: [docs/requirements.md](docs/requirements.md)
- Glossar (Single Source of Truth): [docs/glossary.md](docs/glossary.md)
- Architektur-Design (Stage 2): [docs/design.md](docs/design.md)
- Ursprung und Entscheidungsprotokoll (Stage 1): [bobcat7849/home#2](https://github.com/bobcat7849/home/issues/2)

Der Simulator ersetzt keine Rechts-, Steuer- oder Sozialberatung; alle Ergebnisse sind unverbindliche Orientierung auf Basis vereinfachter Kantonsmodelle mit benanntem Stichtag.

Deployment: statische, rein client-seitige Website auf GitHub Pages (kein Backend; Berechnungen laufen lokal im Browser). Künftige Site-URL: https://bobcat7849.github.io/erbschafts-simulator-ch/
