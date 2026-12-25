---
type: architecture
status: active
created: 2026-05-26
updated: 2026-05-26
tags: [agentbench, eval, architecture]
source: ../eval/README.md
related: ["[[MOC - agentbench]]", "[[AGENTS]]", "[[ORG_MEMORY]]"]
---

# eval (navigation note)

The eval surface for agentbench. Read the canonical file at [`../eval/README.md`](../eval/README.md).

There are two evals. The product benchmarks a harness: 10 tasks in `../tasks/index.ts`, an LLM judge for the 4 hard ones
in `../src/evaluator.ts`, and the scorer in `../src/scorer.ts`. The `eval/` folder tests agentbench itself: the built
command line and MCP server run against a stand-in API, with no paid call. Run it with `pnpm build && pnpm eval`.

## Related Notes

- [[MOC - agentbench]] — navigation hub
- [[AGENTS]] — directory map
- [[ORG_MEMORY]] — "the eval surface IS the product" learning
