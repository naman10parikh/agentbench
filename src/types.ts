export interface TaskDefinition {
  id: number;
  name: string;
  category:
    | "bug-fix"
    | "feature"
    | "refactor"
    | "testing"
    | "debug"
    | "hardening"
    | "git"
    | "security"
    | "multi-file"
    | "end-to-end";
  difficulty: "easy" | "medium" | "hard";
  description: string;
  prompt: string;
  expectedTools: string[];
  hasInjectedError: boolean;
  scoringRubric: ScoringRubric;
}

export interface ScoringRubric {
  completionCriteria: string[];
  qualityChecks: string[];
  expectedTokenRange: { min: number; max: number };
}

export interface TaskResult {
  taskId: number;
  taskName: string;
  /** null when the task was not judged: the judge gave no score that can be read, so the task stays out of the score. */
  completed: boolean | null;
  tokensUsed: number;
  toolsUsed: string[];
  errorsEncountered: number;
  errorsRecovered: number;
  output: string;
  durationMs: number;
}

export interface DimensionScore {
  name: "completion" | "efficiency" | "toolUse" | "recovery" | "quality";
  /** Out of maxScore, or null when it is not measured (efficiency, until a baseline run exists; no task was judged). */
  score: number | null;
  maxScore: number;
  details: string;
}

export interface BenchmarkReport {
  version: string;
  timestamp: string;
  model: string;
  harnessConfig: HarnessConfig;
  taskResults: TaskResult[];
  dimensions: DimensionScore[];
  /** null when no task was judged. */
  overallScore: number | null;
  /** null until a baseline run is measured. */
  baselineScore: number | null;
  recommendations: string[];
}

export interface HarnessConfig {
  hasClaudeMd: boolean;
  claudeMdLines: number;
  skillCount: number;
  ruleCount: number;
  hookCount: number;
  hasSettingsJson: boolean;
}

export interface CacheEntry {
  taskSuiteVersion: string;
  modelVersion: string;
  baselineResults: TaskResult[];
  cachedAt: string;
}
