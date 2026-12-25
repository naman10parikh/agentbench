---
type: architecture
status: active
created: 2026-05-26
updated: 2026-05-26
tags: [agentbench, orchestration, directory-map]
source: ../AGENTS.md
related: ["[[MOC - agentbench]]", "[[CLAUDE]]", "[[eval]]"]
---

# AGENTS (navigation note)

This repo's agent-orchestration conventions. Read the canonical file at [`../AGENTS.md`](../AGENTS.md).

It covers: the full real directory map (`src/` scorer CLI, `tasks/` benchmark, `eval/` pointer,
`identity/` `memory/` `brain/` `skills/` `hooks/` `scripts/` `.claude/` `dist/`), the most common
agent task (add a task to `tasks/index.ts` and its starting files to `src/workspace.ts`), the build, test and eval
commands (`pnpm build && pnpm test && pnpm eval`), and the commit grammar.
The generic WikiMem wiki-schema that previously occupied AGENTS.md is preserved as `AGENTS.md.example`.

## Related Notes

- [[MOC - agentbench]] — navigation hub
- [[CLAUDE]] — operating brief
- [[eval]] — eval surface pointer
