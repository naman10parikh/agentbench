---
type: company-brain
status: active
created: 2026-05-25
updated: 2026-05-26
tags: [agentbench, company-brain, memory]
related: ["[[MOC - agentbench]]", "[[ORG_CONTEXT]]"]
---

# agentbench — ORG_MEMORY (the company brain's memory)

Every agent writes back here after acting. The fleet inherits every workflow's learnings.

## Learnings

- **There are two evals.** The product benchmarks a harness (`tasks/index.ts` and `src/`). `eval/` tests agentbench
  itself against a stand-in API. Do not copy the benchmark into `eval/`.
- **AGENTS.md must describe *this* repo.** The forged scaffold shipped the generic WikiMem
  wiki-schema in `AGENTS.md` (sha `627eebad`). It was rewritten to agentbench's real directory map +
  how-to-add-a-task; the generic template is preserved as `AGENTS.md.example`. Verify any future
  AGENTS.md change still describes the scorer CLI, not a wiki.
- **The benchmark is 10 tasks.** Count them from `loadTasks()` in `tasks/index.ts`, never from the 8 older folders under
  `tasks/`.
- **CI runs `pnpm build`, `pnpm test` and `pnpm eval`.** The `test` script is `vitest run`; keep it a single run, never
  watch mode.
- **Public repo → 0 Energy-internal residuals.** "Energy" the brand is kept; internal maintainer
  names, personal paths, vision-doc names, and customer names must be 0 in shipped docs
  (`scripts/harness-forge/scrub-public.sh` enforces this).

## See also

- [[MOC - agentbench]] · [[ORG_CONTEXT]] · [[CONTEXT]]
