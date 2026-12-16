// public/src/main.js — Orchestrierung (Stub für Ticket #2.1).
// Zustandsloser Import in Node muss ohne DOM möglich bleiben.

export function starteApp(dokument = globalThis.document) {
  if (!dokument || !dokument.documentElement) return;
  dokument.documentElement.dataset.app = 'bereit';
}

if (typeof document !== 'undefined' && document.documentElement) {
  starteApp(document);
}
