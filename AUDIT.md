# Visual audit — 2026-07-09 (Claude, driven via Chrome at localhost:3000)

Full walk of all 14 sidebar sections. Companion to `openwiki/` (which documents what's
real vs simulated). Newest findings first; fixed items are committed same-day.

## Crashes found & FIXED

1. **Stack Containers white-screened the whole app** — `ServiceCatalog.tsx` did
   `variable.split('=')` on env entries; any non-string entry threw and, with **no React
   error boundary anywhere**, blanked the entire cockpit. Now shape-tolerant.
2. **Containment Security white-screened the same way** — `SecurityPolicy.tsx` expected
   audit logs shaped `{action, userEmail, details}`, but the server's `addAuditLog` writes
   `{level, category, message, agentId}` — meaning **every real audit entry crashed the
   view**. Now renders either shape.

## Structural findings (open)

- **No error boundary**: any render error anywhere blanks the app. Wrap the active-view
  switch in `App.tsx` with an error boundary so one bad view degrades to a card instead of
  killing the cockpit. (Highest-value small fix.)
- **Two audit-log shapes exist** (`addAuditLog` vs the SecurityPolicy seed expectation) —
  unify the type in `src/types.ts` and normalize at the server.
- **Most surfaces are simulated** (see `openwiki/agent-system.md`): container stack, A2A
  bus, MCP gateway, workflow step execution, observability profiler, latency/worker
  header chips (fixed `12ms` / `06 / 12`). Real: Gemini task runs, file I/O + diff
  approvals (Staged Approvals holds real pending diffs), HERMES scheduler state, db.json
  persistence, Langfuse tracing of real Gemini calls (server/langfuse.ts, added 2026-07-09).

## Design notes (harvested for the McQueenyML MIND lane)

- The Observability tab's worker-heatmap / resource-wave / chaos-injector composition is
  the exploration-feel reference for MIND (per Kaden). Its data is simulated here; MIND
  implements the same feel against real Prometheus/Tempo/Langfuse.
- Editorial light theme + mono data surfaces read well — MIND stays CRT-phosphor per
  console law, but the tile/wave/heat hierarchy translates.
