import { createCatalogPattern } from "../catalog-factory";
import { SchedulerAgentSupervisorDemo } from "./Demo";
import type { CatalogEntry } from "../catalog-entries";

const definition ={
    "id": "scheduler-agent-supervisor",
    "englishTitle": "Scheduler Agent Supervisor",
    "title": "スケジューラー・エージェント・スーパーバイザー",
    "category": "Reliability & Placement",
    "wave": 5,
    "kind": "reliability",
    "summary": "計画・実行・監視の3役割で分散処理の状態を管理します。",
    "control": "分散処理の段階数",
    "without": "一つの処理が全体の進行と復旧を担当",
    "withPattern": "状態に応じて実行・再試行・補償",
    "services": [
      "Durable Functions",
      "Service Bus",
      "Application Insights"
    ],
    "roles": [
      "スケジューラー",
      "エージェントの作業",
      "スーパーバイザーの観測"
    ],
    "note": "再実行可能な状態と、長時間停止した作業の判断を保存します。"
  } satisfies CatalogEntry;

export const schedulerAgentSupervisorPattern = createCatalogPattern(definition, SchedulerAgentSupervisorDemo);
