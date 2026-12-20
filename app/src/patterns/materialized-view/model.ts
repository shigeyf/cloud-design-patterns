import type { StepModel } from "../../simulation/useSimulation";

export type Scenario = "reads" | "updates" | "growth" | "writes";
export type MaterializedViewConfig = { scenario: Scenario; sourceRows: number; refreshEvery: number };
export const defaultMaterializedViewConfig: MaterializedViewConfig = { scenario: "reads", sourceRows: 10, refreshEvery: 3 };

export const rowsPerUnit = 1000;
// Reading the prepared view always touches a single summary row.
export const viewReadRows = 1;

export type Operation = "query" | "change" | "import";

export const scripts: Record<Scenario, readonly Operation[]> = {
  reads: ["query", "query", "query", "query", "query", "query"],
  updates: ["query", "change", "query", "query", "change", "query", "query", "query"],
  growth: ["query", "import", "query", "query", "import", "query", "query", "query", "query"],
  writes: ["change", "query", "change", "change", "query", "change", "change", "query"],
};

export type Outcome =
  | { kind: "query"; version: number; work: number; stale: boolean }
  | { kind: "write"; version: number; rows: number };

export type Totals = { queryWork: number; refreshWork: number; stale: number };

export type MaterializedViewState = {
  step: number;
  total: number;
  rows: number;
  version: number;
  viewVersion: number;
  lastRefresh: number;
  direct: Totals;
  guarded: Totals;
  last: { operation: Operation; direct: Outcome; guarded: Outcome; refreshedRows: number | null } | null;
};

const emptyTotals = (): Totals => ({ queryWork: 0, refreshWork: 0, stale: 0 });

export const totalWork = ({ queryWork, refreshWork }: Totals) => queryWork + refreshWork;


export const materializedViewModel: StepModel<MaterializedViewConfig, MaterializedViewState> = {
  initial: ({ scenario, sourceRows }) => ({
    step: 0, total: scripts[scenario].length, rows: sourceRows * rowsPerUnit, version: 0, viewVersion: 0, lastRefresh: 0,
    direct: emptyTotals(), guarded: emptyTotals(), last: null,
  }),
  isComplete: state => state.step >= state.total,
  advance(previous, { scenario, sourceRows, refreshEvery }) {
    const operation = scripts[scenario][previous.step];
    if (!operation) return previous;
    const step = previous.step + 1;
    let { rows, version, viewVersion, lastRefresh } = previous;
    let direct = previous.direct;
    let guarded = previous.guarded;
    let outcomes: { direct: Outcome; guarded: Outcome };

    if (operation === "query") {
      const stale = viewVersion !== version;
      outcomes = {
        direct: { kind: "query", version, work: rows, stale: false },
        guarded: { kind: "query", version: viewVersion, work: viewReadRows, stale },
      };
      direct = { ...direct, queryWork: direct.queryWork + rows };
      guarded = { ...guarded, queryWork: guarded.queryWork + viewReadRows, stale: guarded.stale + Number(stale) };
    } else {
      version += 1;
      if (operation === "import") rows += (sourceRows * rowsPerUnit) / 2;
      outcomes = { direct: { kind: "write", version, rows }, guarded: { kind: "write", version, rows } };
    }

    // The refresh job runs after the step's operation, so a read just before it still sees the old view.
    let refreshedRows: number | null = null;
    if (version !== viewVersion && step - lastRefresh >= refreshEvery) {
      refreshedRows = rows;
      guarded = { ...guarded, refreshWork: guarded.refreshWork + rows };
      viewVersion = version;
      lastRefresh = step;
    }

    return {
      step, total: previous.total, rows, version, viewVersion, lastRefresh, direct, guarded,
      last: { operation, ...outcomes, refreshedRows },
    };
  },
};
