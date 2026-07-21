# DocOps Harness Agent Contract

This repository is the external operating surface for McQueenyML DocOps. Read this file, `README.md`, and `openwiki/quickstart.md` before changing code; use `PLAN.md` and the relevant OpenWiki page for deeper context.

## Authority

- `C:/McQueenyML` is the canonical project authority. Docker mounts it read-only; bare-metal adapters must enforce the same boundary.
- The primary Operate surfaces are read-only: MISSIONS board, filtered repository browser, Crew evidence review, and native DocOps health schedules.
- The scheduler may call only McQueenyML's checked-in `GET /api/agents/docops-check` contract. Reject responses that do not prove zero mutation.
- Agent, workflow, MCP, service, metrics, sample workspace, and sandbox approval features belong to `Lab`. Persisted labels such as `authorized` describe lab records; they do not prove a live executor or project authority.
- Do not add McQueenyML writes, Crew dispatch, Review acceptance, GitHub writes, or delegated command execution without an exact upstream request/result contract, bounded paths, patch evidence, and explicit human approval.
- The server has no authentication. Keep host exposure bounded by the firewall and a trusted network or tailnet.

## Engineering Rules

- Preserve realpath containment, symlink rejection, secret filtering, text-only limits, and the read-only McQueenyML mount.
- Keep real and simulated behavior named accurately in UI, API, tests, and docs. Never fabricate command execution, worker completion, service state, or observability data as real.
- Store workstation-local state only under `runtime-state/` and lab files under `workspaces/`; do not copy canonical McQueenyML state into either.
- Prefer existing TypeScript, React, Express, and local helper patterns. Keep changes scoped and preserve unrelated work.
- Set `NODE_ENV` through the process or deployment environment, not `.env`; Vite reserves production mode during builds.
- Update `README.md`, `PLAN.md`, `AUDIT.md`, or the relevant `openwiki/*.md` when behavior or an operating contract changes.

## Validation

Run the checks that cover the change. Before commit, run the full local gate:

```powershell
npm test
npm run lint
npm run build
docker compose config --quiet
```

Review `git status`, unstaged diff, and staged diff before a scoped commit. Never commit `.env`, secrets, generated runtime state, or unrelated changes. Do not claim a deployment is live until the container and HTTP surfaces are checked.
