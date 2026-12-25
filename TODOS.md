# agentbench — TODOS

Human- and agent-readable checklist for contributors and automated agents.
Each item has a unique ID so PRs can reference a specific gap.

## Completed

- [x] **SCORE-001** — Unit tests for scorer.ts with real assertions on known inputs (`src/scorer.test.ts`)
- [x] **MCP-001** — MCP server exposing a `score-a-harness` tool (`src/mcp-server.ts`)
- [x] **MCP-002** — `.claude-plugin/manifest.json` declaring the MCP server as a Claude Code plugin
- [x] **EVAL-001**: golden eval of the whole command line against a stand-in API (`eval/golden.sh`, run by `pnpm eval`)
- [x] **TASK-009**: task 9, refactor 3 files to extract a shared utility (`tasks/index.ts`)
- [x] **TASK-010**: task 10, add a REST endpoint with validation and tests (`tasks/index.ts`)
- [x] **CI-001**: GitHub Actions runs build, test and eval (`.github/workflows/ci.yml`)

## Open

- [ ] **SCORE-002** — Fill `scoreToolUse` TODO: compare actual tools against `task.expectedTools` (currently scores by diversity only)
- [ ] **SCORE-003** — Fill `scoreQuality` TODO: wire LLM-as-judge scores from `evaluator.ts` into the quality dimension (currently placeholder)
- [ ] **EVAL-002**: golden tasks for a judge score under 50, an HTTP error and an unreadable judge reply (see `eval/README.md`)
- [ ] **CACHE-001** — Add TTL to `src/cache.ts` (currently cached indefinitely; stale baselines skew results)

## How to contribute

1. Pick an item, open a PR referencing the ID (e.g. `fix(scorer): close SCORE-002`).
2. Unit-test your change (Hamel L1 assertion test minimum).
3. Run `pnpm build && pnpm test` — both must be green before merging.
4. Mark the checkbox `[x]` in this file and include it in your commit.
