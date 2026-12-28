import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import chalk from "chalk";
import boxen from "boxen";
import type { BenchmarkReport } from "./types.js";

export function printScorecard(report: BenchmarkReport): void {
  const overall = report.overallScore;
  const scoreColor =
    overall === null
      ? chalk.dim
      : overall >= 70
        ? chalk.green
        : overall >= 40
          ? chalk.yellow
          : chalk.red;

  const lines: string[] = [
    scoreColor.bold(`  HARNESS SCORE: ${overall === null ? "none" : `${overall} / 100`}`),
    "",
  ];

  for (const dim of report.dimensions) {
    const label = dim.name.padEnd(12);
    if (dim.score === null) {
      lines.push(`  ${label} ${chalk.dim(dim.name === "efficiency" ? "not measured yet" : "not measured")}`);
      continue;
    }
    const bar = buildProgressBar(dim.score, 10);
    lines.push(`  ${label} ${bar}  ${dim.score}%`);
  }

  const notJudged = report.taskResults.filter((r) => r.completed === null);
  if (notJudged.length > 0) {
    lines.push(`  not judged   task ${notJudged.map((r) => r.taskId).join(", ")}: left out of the score`);
  }

  lines.push("");
  if (report.baselineScore === null || overall === null) {
    lines.push(`  vs. baseline: ${chalk.dim("not measured yet")}`);
  } else {
    const delta = overall - report.baselineScore;
    const deltaStr =
      delta >= 0 ? chalk.green(`+${delta}`) : chalk.red(`${delta}`);
    lines.push(`  vs. baseline: ${deltaStr} points`);
  }

  if (report.recommendations.length > 0) {
    lines.push(`  Top tip: ${report.recommendations[0]}`);
  }

  const card = boxen(lines.join("\n"), {
    padding: 1,
    borderStyle: "round",
    borderColor: "cyan",
    title: "agentbench",
    titleAlignment: "center",
  });

  console.log();
  console.log(card);
  const reportPath = writeReport(report);
  console.log();
  console.log(chalk.dim(`  Full report: ${reportPath}`));
  console.log();
}

function buildProgressBar(percent: number, width: number): string {
  const filled = Math.round((percent / 100) * width);
  const empty = width - filled;

  const color =
    percent >= 70 ? chalk.green : percent >= 40 ? chalk.yellow : chalk.red;

  return color("█".repeat(filled)) + chalk.dim("░".repeat(empty));
}

export function writeReport(report: BenchmarkReport): string {
  const dir = join(process.cwd(), ".agentbench");
  mkdirSync(dir, { recursive: true });
  const day = report.timestamp.slice(0, 10);
  // Each run costs money: a later run on the same day gets its own file and never replaces an earlier report.
  for (let n = 1; ; n++) {
    const filename = n === 1 ? `report-${day}.json` : `report-${day}-${n}.json`;
    try {
      writeFileSync(join(dir, filename), JSON.stringify(report, null, 2), { flag: "wx" });
      return `.agentbench/${filename}`;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "EEXIST") throw err;
    }
  }
}

export function printJson(report: BenchmarkReport): void {
  console.log(JSON.stringify(report, null, 2));
}
