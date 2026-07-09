# agentic-workstation — direction (2026-07-09, Kaden + Claude)

## What this is becoming

**Target: the DocOps/MISSIONS operating surface** (Kaden 2026-07-09). McQueenyML already has
its own Console/control-plane (ULTRON) for the *product* side-system; DocOps — which also owns
MISSIONS — has no dedicated cockpit of its own. This app's real bones fit that job exactly:

| Workstation surface (today mostly simulated) | DocOps/MISSIONS reality it should adopt |
|---|---|
| Task Workbench + Staged Approvals (diff review — REAL) | plans-steward / crew worker runs + their proposed doc diffs behind the human gate |
| Agent Consoles + A2A Router (sim) | Crew registry (`workers/crew.registry.json`) + A2A handoff packets (`tools/docops.py handoff`) |
| HERMES scheduler (REAL state) | scheduled DocOps checks (`check --strict`), compression sweeps, drift sentinels |
| Workspaces/Explorer & Wiki (REAL file I/O) | the McQueenyML long-term-memory docs as the browsable workspace |
| Observability tab (sim) | DocOps mission feed + `docs_validator_pass` metrics (already in Prometheus) |
| MCP Gateway (sim) | actual MCP profile management for crew workers |

Phasing (each slice replaces one simulated surface with the DocOps-real equivalent; nothing
big-bang): **W1** point Workspaces at a mounted McQueenyML docs checkout + read-only mission
feed (`ui/public/ops/missions.json` shape) · **W2** Staged Approvals consumes a crew worker's
proposed diffs (plans-steward test-run output) — the human gate lives HERE · **W3** HERMES
drives real scheduled DocOps runs · **W4** retire remaining sims or mark them DEMO explicitly.
Coordination: `C:/McQueenyML/plans/MISSIONS.md` owns the DocOps side; this file owns the
workstation side. Gemini agent-runs + Langfuse tracing stay as-is (real already).

## Hardening backlog (audit 2026-07-09)

- [x] View-level React error boundary (two white-screen crashes contained; `App.tsx`)
- [x] ServiceCatalog / SecurityPolicy shape-tolerant renders
- [ ] **Security: bind published ports to localhost** (`3000:3000` → `127.0.0.1:3000:3000`,
      same for Langfuse 3010 + MinIO 9090/9091) unless LAN access is wanted — the app has NO
      auth and the API can write files + run approved commands in `workspaces/`.
- [ ] **Security: `/api/config` leaks masked-but-present secret names**; audit before any
      non-local exposure. The Gemini key lives server-side only (good).
- [ ] Unify the two audit-log shapes (`addAuditLog` vs SecurityPolicy's expectation) in
      `types.ts` + normalize at the server.
- [ ] Perf: `db.json` is a synchronous full-file write per mutation (fine local-only; revisit
      before any multi-user use). PORT env var is dead (hardcoded 3000 in server.ts).

## Standing references

`AUDIT.md` (2026-07-09 walk: real-vs-sim inventory) · `openwiki/` (generated docs) ·
McQueenyML `plans/MISSIONS.md` + `architecture/mission-control.md` (the side-system this serves).
