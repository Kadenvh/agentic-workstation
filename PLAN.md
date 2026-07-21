# agentic-workstation - DocOps harness direction (updated 2026-07-21)

## What this is

**Identity: the DocOps/MISSIONS operating surface** (adopted 2026-07-19). McQueenyML already has
its own Console/control-plane (ULTRON) for the *product* side-system; DocOps — which also owns
MISSIONS — has no dedicated cockpit of its own. This app's real bones fit that job exactly:

| Workstation surface | DocOps/MISSIONS contract |
|---|---|
| Evidence Review + Sandbox Approvals | plans-steward / crew worker evidence now; exact doc diffs behind a human gate when the Crew result contract carries them |
| Agent Consoles + A2A Router (sim) | Crew registry (`workers/crew.registry.json`) + A2A handoff packets (`tools/docops.py handoff`) |
| DocOps schedules (real) | scheduled native read-only health checks now; compression and drift workers only after upstream authority contracts |
| Repository browser (real) | the filtered, read-only McQueenyML checkout and long-term-memory docs |
| Lab simulated metrics | DocOps mission feed + `docs_validator_pass` metrics (already in Prometheus) |
| MCP Gateway (sim) | actual MCP profile management for crew workers |

Phasing (each slice replaces one simulated surface with the DocOps-real equivalent; nothing
big-bang): **W1** point the primary UI at a mounted McQueenyML checkout + read-only mission
feed (`ui/public/ops/missions.json` shape) - **complete**. **W2a** project validated Crew
test-run evidence into a primary read-only review surface - **complete**. **W2b** accept exact
Crew mutation proposals behind the human gate - pending an upstream result contract that includes
target paths, reviewed baselines, and patches. **W3a** the native scheduler runs real read-only DocOps
checks - **complete**. **W3b** scheduled curation or worker runs remains gated on upstream authority.
**W4a** keeps task runs and generated metrics explicitly named under `Lab` - **complete**.
**W4b** retires or replaces the remaining simulations as real authority contracts become available.
Coordination: `C:/McQueenyML/plans/MISSIONS.md` owns the DocOps side; this file owns the
workstation side. Gemini agent-runs + Langfuse tracing stay as-is (real already).

## Adoption state (2026-07-21)

- [x] DocOps is the primary product identity and operating view.
- [x] McQueenyML is mounted directly and read-only; it is not cloned into workstation state.
- [x] The live mission board and crew evidence drive the dashboard.
- [x] Canonical source browsing excludes secrets, generated corpora, dependency trees, and symlinks.
- [x] Workspace file APIs and diff application enforce realpath containment.
- [x] Approval requests identify an exact task diff; fake command execution output is removed.
- [x] Legacy experimental controls are grouped under `Lab`.
- [x] Crew-worker test-run results are validated and exposed through the read-only Evidence Review.
- [x] Seeded task diffs and their mutation controls are explicitly isolated as `Sandbox Approvals`.
- [ ] Extend the Crew result schema with exact mutation proposals before connecting it to apply controls.
- [x] Replace the simulated scheduler with a timezone-aware native DocOps health check and bounded evidence history.
- [x] Keep sandbox task runs and generated metrics explicitly named and grouped under `Lab`.
- [ ] Add scheduled curation or worker jobs only after McQueenyML defines their mutation and authority contracts.
- [ ] Replace or retire simulated MCP, A2A, service, and workflow state.

## Hardening backlog (audit 2026-07-09)

- [x] Add a view-level React error boundary so one component cannot white-screen the cockpit.
- [x] Make ServiceCatalog / SecurityPolicy tolerant of both persisted audit and env shapes.
- [ ] **Security: add authentication or trusted ingress before untrusted exposure.** Wildcard
      publishes for ports 3000, 3010, 9090, and 9091 are intentional so `frank:<port>` works
      across local adapters; keep them bounded by the host firewall and trusted network.
- [x] **Security: canonicalize workspace paths and reject traversal/symlink escapes** for file
      reads, writes, searches, and approved diffs.
- [ ] **Security: `/api/config` leaks masked-but-present secret names**; audit before any
      non-local exposure. The Gemini key lives server-side only (good).
- [ ] Unify the two audit-log shapes (`addAuditLog` vs SecurityPolicy's expectation) in
      `types.ts` + normalize at the server.
- [ ] Perf: `db.json` is a synchronous full-file write per mutation (fine local-only; revisit
      before any multi-user use).
- [x] Honor a validated `PORT` process variable with a `3000` fallback.

## Standing references

`AUDIT.md` (2026-07-09 walk: real-vs-sim inventory) · `openwiki/` (generated docs) ·
McQueenyML `plans/MISSIONS.md` + `architecture/mission-control.md` (the side-system this serves).
