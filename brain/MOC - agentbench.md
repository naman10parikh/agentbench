---
type: moc
status: active
created: 2026-05-25
updated: 2026-05-26
tags: [agentbench, moc, harness]
related: ["[[ORG_CONTEXT]]", "[[ORG_MEMORY]]"]
---

# MOC — agentbench

Master hub for this harness's brain. agentbench is **"Lighthouse for AI coding harnesses"** — a
scorer CLI that holds the model constant and measures the *harness* (CLAUDE.md, skills, hooks,
rules) by sending 10 coding tasks to a model and scoring the first replies out of 100. This note wikilinks
every doc in the repo and names every top-level folder so nothing is orphaned.

## Doc spine (repo front doors)

- [[README]] — human / OSS front door: install, what it measures, the 5 dimensions, the task list
- [[CLAUDE]] — what is specific to Claude Code: hooks, sub-agents, MCP, the plugin
- [[AGENTS]] — instructions for every agent: tools, scoring, build/test, what not to do, directory map, how to add a benchmark task, commit grammar
- [[CONTEXT]] — current state + what's next + pointers to deeper docs
- [[QUICKSTART]] — the one command to run, inline (`npx agentbench`)
- [[CONTRIBUTING]] — how to add tasks, improve scoring, submit code changes
- [[CHANGELOG]] — release history (v1.0.0)

## Company Brain

- [[ORG_CONTEXT]] — what this harness is and the context every agent reads before acting
- [[ORG_MEMORY]] — what the fleet has learned (writes back here after acting)

## Architecture

- [[eval]] — the eval surface (the real eval lives one level up in `tasks/` + `src/`)
- Product source: `src/` — CLI (`index.ts`), `runner.ts`, `harness-detector.ts`, `workspace.ts`,
  `evaluator.ts`, `scorer.ts`, `reporter.ts`, `cache.ts`, `types.ts`
- Benchmark: the 10 tasks in `tasks/index.ts`, with their starting files in `src/workspace.ts`. The 8 numbered folders
  under `tasks/` are older reference material that the code does not read

## Operations

- `scripts/` — maintenance: `memory-search.sh`
- `.claude/` — inherited Claude Code harness: `rules/` (`core.md` in every chat, the rest for matching files), `hooks/`, `agents/`, `skills/`
- `archive/`: the harness that was replaced on 25 December 2026, in `2026-12-25-lean-harness/`
- `memory/` — `MEMORY.md` (long-term index) + `LEARNINGS.md` (append-only) + `topics/` `daily/` `archive/` `maintainer-prompts/`
- `identity/` — agent identity scaffold: `SOUL.md`, `BRAND.md`, `HEARTBEAT.md`, `MEMORY.md`
- `skills/`: the plugin's four skills, `benchmark-harness`, `add-benchmark-task`, `sandbox-run` and `memory-search`
- `hooks/`: the plugin's harness-change hook (`hooks.json` and `harness-change.mjs`)
- `dist/` — build output (tsc); the published bin is `dist/src/index.js`
- `node_modules/` — installed dependencies (not tracked)

## Decisions

- AGENTS.md was the mis-copied WikiMem wiki-schema (sha `627eebad`); rewritten to be
  agentbench-specific (CP104), original preserved as `AGENTS.md.example`. See [[ORG_MEMORY]].
