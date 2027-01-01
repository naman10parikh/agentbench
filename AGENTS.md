# AGENTS.md: agentbench

> The one set of instructions for every coding agent (Codex, Cursor, OpenCode, Copilot, Gemini CLI, Claude Code) and
> for the people steering them. `CLAUDE.md` and `GEMINI.md` import this file.

## What it does

agentbench puts a number on a coding agent's harness: its `CLAUDE.md`, skills, rules and hooks. It has two scores.
The **static score** reads the harness files and scores them out of 100 with no API call. The **benchmark** holds
the model fixed, sends 10 coding tasks to the Anthropic API with your `CLAUDE.md` in the system prompt, and scores
the replies on five dimensions. Its agent employee is **Lumen** ([identity/SOUL.md](identity/SOUL.md)), whose job is
**evals**. Use it to measure a harness change instead of arguing about it.

## Tools and how to call them

**Command line** (`agentbench`, TypeScript, built to `dist/src/index.js`):

| Command | What it does |
| --- | --- |
| `agentbench score [path] --json` | the static score: CLAUDE.md length, skills, rules, hooks, 25 points each; no API call |
| `agentbench` or `agentbench benchmark` | the benchmark: 10 tasks through the Anthropic API (needs `ANTHROPIC_API_KEY`, costs money) |
| `agentbench --task <n>` | one task of the benchmark (1 to 10) |
| `agentbench --json` · `--verbose` · `--compare <CLAUDE.md>` · `--no-cache` | report as JSON, show each task, score another CLAUDE.md, skip the cache |
| `agentbench --model <id>` · `--judge-model <id>` | the two models are settings; or set `AGENTBENCH_MODEL` and `AGENTBENCH_JUDGE_MODEL` |
| `agentbench sandbox-run --task <n>` | boot an E2B microVM with a task's starting files (needs `E2B_API_KEY`) |
| `agentbench memory-search "<query>"` | BM25 search over `memory/`, `identity/`, `brain/` and five root files of the current folder |
| `agentbench --help` · `agentbench --version` | help and version |

Each task call and sandbox check that finishes, and each whole run, appends a line to `.agentbench/runs.jsonl` in the
folder you ran it in. For a cost, add up the `task` lines: the `benchmark` line prices all tokens at the input rate.
Judge calls and failed tasks are not logged, so tell the person the real cost can be higher.

**MCP server** (`agentbench-mcp`, stdio, 1 tool): `score-a-harness` returns the static score for the current folder
or a `targetPath`. Start it with `npx -y -p github:naman10parikh/agentbench agentbench-mcp`.

**Skills** ([skills/](skills/)): `benchmark-harness` scores a harness; `add-benchmark-task` grows the benchmark;
`sandbox-run` checks a task's files in a microVM; `memory-search` searches this repository's memory.

**Sub-agents** ([.claude/agents/](.claude/agents/)): `bench-runner` scores a harness and explains the number;
`task-author` adds or fixes a benchmark task.

## How the benchmark scores (what the code does today)

Each task is one Messages API call. The system prompt holds the first 4,000 characters of your `CLAUDE.md` and the
list of the task's files; skills, rules and hooks are counted in the report but not sent. An `@file` import in `CLAUDE.md` is not followed: the model sees that literal line, and the static score counts the lines of `CLAUDE.md` alone. The tools the call offers
are never run: only the first reply is read.

| Dimension | How it is computed |
| --- | --- |
| Completion | share of tasks done. A task is done when the reply calls a tool and the reply, with one `[tool: name(input)]` line per call, is longer than 50 characters. The 4 hard tasks skip that rule: only an LLM judge score of 50 or more counts, even with no tool call. A task that was not judged is left out. |
| Efficiency | baseline tokens divided by your tokens. No baseline run exists yet, so the report shows it as not measured (`score: null`). |
| Tool use | 15 points for each of the 5 offered tools that any task calls, so at most 75. |
| Recovery | of the replies that mention "error", "failed" or "exception", the share of tasks done; 50 when none do. |
| Quality | the average of the done rate and the share of replies with none of those words. |

The overall score is the average of the measured dimensions, four today. The report's `baselineScore` is `null`
until a baseline run is measured.

A failed API call is recorded as a task that is not done, with a warning in the terminal. When every task fails that way
(a bad key, a wrong model, no network), the run stops with the error and exit code 1 and prints no score. When the
judge's reply holds no score from 0 to 100, or its call fails, the task is not judged: `completed` is `null`, the
scorecard names the task, and it stays out of completion, recovery and quality. When no task was judged, there is no
overall score. Before you report a number, look for `Runner error:` in each task's `output` and for tasks that were not judged.

## Build & test (keep these green)

```bash
pnpm install
pnpm build          # tsc → dist/
pnpm test           # vitest run
pnpm eval           # surfaces, then most of the CLI, not `sandbox-run`, against a stand-in API, pass^3 (no paid call)
pnpm lint           # tsc --noEmit
pnpm dev score .    # run one CLI command from source. Never run bare `pnpm dev`: it is the paid benchmark
```

- `pnpm eval` tests `dist/` and builds only when `dist/` is missing. Run `pnpm build` first, or you test old code.
- `pnpm eval` needs `python3` and `bash`.
- `pnpm test` runs the unit tests in `src/*.test.ts`: the static score, the runner, the judge of hard tasks, failed API
  calls, the reports, the MCP server and the session hook. In `pnpm eval` the stand-in judge always answers 80 and no
  call fails. A change to the hard-task rule or to API error handling shows only in `pnpm test`: `src/properties.test.ts`, `src/runner-judge.test.ts` and
  `src/runner-api-failure.test.ts`. `src/properties.test.ts` tries marks of 49 and 50, so it catches a small move of the pass mark.

Done means `pnpm build && pnpm test && pnpm eval` passes, and you ran the command you changed and read its output.
Never use the paid benchmark as that check. To run a benchmark change by hand for free, start `node eval/stub-api.mjs`, which prints a port. In a second shell run `ANTHROPIC_BASE_URL=http://127.0.0.1:<port> ANTHROPIC_API_KEY=stub-tool node dist/src/index.js --no-cache --task 7`. CI (`.github/workflows/ci.yml`) runs build, test and eval on every push
to `main` and every pull request to `main`. Pushing a `v*` tag publishes a public GitHub release
(`.github/workflows/release.yml`): never push one unless you were asked to.

## What not to do

- Never let `pnpm eval` or a test call the real API: eval uses `eval/stub-api.mjs`, and `vitest.config.ts` empties the key for unit tests.
- Never run the paid benchmark for someone without their consent; offer the static score first.
- Never write a model ID into a file or a script. The only exceptions are the defaults in `run.sh`, `src/index.ts` and
  `src/evaluator.ts` and the price table in `src/observability.ts`. A model missing from that table is priced at 3 and
  15 dollars per million input and output tokens. To use another model, pass a flag or set an environment variable.
- Never claim the benchmark compiles or tests the model's code: it reads one reply per task.
- Never count tasks from the folders under `tasks/`: the benchmark is `loadTasks()` in `tasks/index.ts`.
- Never commit a key, a home path or a run log (`.agentbench/`).
- Never merge a change that fails `pnpm test` or `pnpm eval`.

## Directory map (this repo's actual structure)

```
src/                      # The product — the scorer CLI
  index.ts                #   CLI entry (commander): score, benchmark (default), sandbox-run, memory-search
  runner.ts               #   Sends each task to the Messages API with the harness in the system prompt
  harness-detector.ts     #   Reads CLAUDE.md, settings, skills and rules; counts hooks in both settings files
  static-score.ts         #   The free static score (used by `agentbench score` and the MCP tool)
  workspace.ts            #   Each task's starting files, written to a temporary folder
  evaluator.ts            #   The LLM judge for the hard tasks
  scorer.ts               #   Turns task results into 5 dimension scores (runner.ts averages them)
  reporter.ts             #   Terminal scorecard, JSON output, report file
  observability.ts        #   Append-only run log with tokens and estimated cost (.agentbench/runs.jsonl)
  sandbox.ts              #   E2B microVM boot with a task's starting files
  memory-index.ts         #   BM25 index behind memory-search
  mcp-server.ts           #   The `agentbench-mcp` stdio server
  cache.ts                #   Baseline cache (sha256 of task-suite + model version)
  types.ts                #   Shared TaskDefinition / report types
tasks/index.ts            # The benchmark: the 10 tasks (definitions, prompts, rubrics)
tasks/NN-<name>/          # Older reference folders (starting state + a solution); only `run.sh` reads them, not the benchmark
eval/                     # Evals of agentbench itself: surfaces.py, golden.sh, stub-api.mjs, run.sh
scripts/                  # improve.mjs (one turn of the improvement loop) + inherited maintenance scripts
skills/ hooks/            # The plugin's skills and hooks
identity/                 # Agent identity: SOUL.md, BRAND.md, HEARTBEAT.md, MEMORY.md
memory/                   # Long-term memory: MEMORY.md (index) + LEARNINGS.md + topics/daily/archive
brain/                    # Obsidian navigation graph: MOC + ORG_CONTEXT + ORG_MEMORY
.claude/                  # Claude Code harness: rules/, hooks/, agents/, skills/, settings.json
.claude-plugin/           # Claude Code plugin manifest and one-plugin marketplace
dist/                     # Build output (tsc, also run by `prepare` on install)
```

## How to extend the benchmark (the most common agent task)

Follow [`skills/add-benchmark-task/SKILL.md`](skills/add-benchmark-task/SKILL.md): add the task to
`tasks/index.ts`, add its starting files to `TASK_FIXTURES` in `src/workspace.ts`, then run
`pnpm build && pnpm test && pnpm eval`. The golden eval runs every task against a stand-in API. Never add a
`tasks/index.js`: the unit tests would load it instead of `tasks/index.ts`.

## Commit grammar (so git snap-back works at 3 granularities)

This repo follows Conventional Commits, with these benchmark-specific scopes:

- `feat(task):` — add or change a benchmark task
- `feat(scorer):` / `feat(evaluator):` — change how harnesses are graded
- `feat(detector):` — change what `harness-detector.ts` reads from a harness
- `fix:` / `refactor:` / `docs:` / `ci:` / `test:` — standard scopes

One concern per commit so a single task, scorer change, or doc pass can be reverted independently.

## Where the harness is

The harness for work on this repository is in `.claude/`. Claude Code loads `.claude/rules/core.md` in every chat and
the other rules only for matching files. Any other agent: before a non-trivial change, read `core.md` and
`typescript.md` in that folder.

Smaller models: read the files in `.claude/rules/steps/` before you start. Do not edit `.claude/settings.json` for this:
both guards are wired there. A person who wants them loaded in every chat can set `claudeMdExcludes` to `[]`.

The harness it replaced is in `archive/2026-12-25-lean-harness/`.
