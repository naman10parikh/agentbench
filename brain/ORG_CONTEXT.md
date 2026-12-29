---
type: company-brain
status: active
created: 2026-05-25
updated: 2026-05-26
tags: [agentbench, company-brain, context]
related: ["[[MOC - agentbench]]", "[[ORG_MEMORY]]"]
---

# agentbench — ORG_CONTEXT (the company brain's context)

Every agent reads this before acting. "If it is recorded, it happened to the AI."

agentbench is **"Lighthouse for AI coding harnesses"**: a TypeScript CLI (`npx agentbench`) that
benchmarks a Claude Code setup and returns a score out of 100. Its core thesis is that the
*harness* — the `CLAUDE.md`, skills, hooks, and rules wrapped around a model — changes what an
agent finishes and what it costs, so the benchmark holds the model constant and measures the scaffold.
On one research test GPT-5.4 scored 51.3% in one harness and 94.9% in another
([arXiv 2606.26158](https://arxiv.org/abs/2606.26158)). The older pair, 42% vs 78%, shrank to 82.1% vs 89.7% when its test
was corrected, so do not quote it.

It works by detecting a target harness (`src/harness-detector.ts`), then sending the 10 tasks in `tasks/index.ts` to the
Messages API, one call per task. The user's real code is never touched, and the model's tool calls are never run. The
first reply is scored on five dimensions: completion, efficiency, tool use, recovery and quality. The 4 hard tasks also
go to an LLM judge (`src/evaluator.ts`). No baseline run exists yet, so efficiency and the baseline show as not measured.

This repo is itself an agent-native harness forged from Energy (CP103): Energy is the control
center and agentbench is a self-contained flavor that carries the same formula (identity / memory
+ brain / product source / eval / skills / hooks / subagents / rules). It is a PUBLIC OSS repo, so
no Energy-internal references, personal paths, or maintainer names leak into shipped docs.

## See also

- [[MOC - agentbench]] — navigation hub for every doc and folder
- [[ORG_MEMORY]] — durable learnings the fleet writes back
- [[CLAUDE]] — operating brief · [[AGENTS]] — directory map + how to add a task
