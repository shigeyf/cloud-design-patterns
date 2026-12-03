import type { Pattern } from "../../app/pattern";
import { QueueDemo } from "./QueueDemo";

export const queuePattern = {
  id: "queue-based-load-leveling",
  title: "キューによる負荷平準化",
  englishTitle: "Queue-Based Load Leveling",
  category: "Messaging / Throughput",
  wave: 0,
  model: "stepped",
  summary: "同じ急増をキューあり・なしで比較し、処理先を守る代わりにどれだけ待ちが生じるかを見ます。",
  objectives: [
    "キューは一時的な負荷の急増を吸収するが、処理能力自体は増やさない。",
    "到着が処理能力を上回り続けると待ちが積み上がり、容量に達すれば新規受付も拒否される。",
  ],
  Demo: QueueDemo,
  architecture: {
    description: "受付とデータベースへの保存を分け、処理側が安全な速度で追いつけるようにする構成です。",
    nodes: [
      { name: "クライアント", role: "処理を依頼" },
      { name: "Azure App Service", role: "入力を検証し、作業を受け付ける", via: "HTTP で依頼" },
      { name: "Azure Service Bus", role: "メッセージを保持するキュー", via: "作業を投入" },
      { name: "Azure Functions", role: "メッセージを受信し、並列度を制御して処理", via: "待ち分を受信" },
      { name: "Azure SQL Database", role: "結果を永続化", via: "結果を保存" },
    ],
    response: "Azure App Service → クライアント：投入成功後に HTTP 202 を返す構成例です。202 は受付済みを示し、保存完了ではありません。",
  },
  notes: [
    "処理結果が必要な場合は、状態確認用の API などを別途設計します。すぐに結果が必要な同期処理には向きません。",
    "Functions の最大並列度が高すぎると、SQL Database に負荷が移ります。滞留件数だけでなく最古メッセージの経過時間も監視します。",
    "デモはステップ内で処理を完了する簡易モデルです。永続化・再試行・重複配送・タイムアウトは再現しません。",
  ],
  references: [
    { label: "Microsoft Learn: キュー ベースの負荷平準化", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/queue-based-load-leveling" },
    { label: "Amazon Builders’ Library: キューの滞留", url: "https://builder.aws.com/content/3EuRcgkTP1MI0c7zM8W6HL3WIqA/avoiding-insurmountable-queue-backlogs" },
  ],
} satisfies Pattern;
