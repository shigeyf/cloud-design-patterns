import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";
import { TransactionalOutboxDemo } from "./Demo";

export const transactionalOutboxPattern = {
  id: "transactional-outbox",
  title: "トランザクショナルアウトボックス",
  englishTitle: "Transactional Outbox",
  category: "Data & Consistency",
  wave: 4,
  model: "stepped",
  Demo: TransactionalOutboxDemo,
  summary: "状態の更新と、送信するメッセージの記録を同じトランザクションで保存し、別のリレーが後からメッセージを発行します。データベースの更新とメッセージ発行の不整合を防ぎます。",
  objectives: [
    "データベースの更新とメッセージ発行を別々に行うと、その間のクラッシュやブローカーの障害でメッセージが失われることを確認する。",
    "状態の更新とアウトボックスの記録を 1 つのトランザクションに入れると、メッセージが後から必ず発行されることを確認する。",
    "リレーの再送で重複配信が起こりうること（at-least-once）と、冪等なコンシューマーが必要な理由を理解する。",
  ],
  architecture: {
    description: "アプリは、状態の更新とアウトボックスのイベントを Azure Cosmos DB の同じ論理パーティションにトランザクション バッチで書き込みます。変更フィードを Azure Functions の Azure Cosmos DB トリガー（または変更フィード プロセッサ）で読み取るリレーが、イベントを Azure Service Bus に発行します。配信は at-least-once なので、コンシューマーは重複を処理できる必要があります。",
    nodes: [
      { name: "クライアント", role: "注文などの要求を送る" },
      { ...azureServices.cosmosDb, role: "注文の状態とアウトボックスのイベントを、同じ論理パーティションにトランザクション バッチで保存する", via: "1 つのトランザクション" },
      { ...azureServices.functions, role: "変更フィードからイベントを読み取り、Service Bus へ発行するリレーとして動く", via: "変更フィード" },
      { ...azureServices.serviceBus, role: "イベントを受け取り、コンシューマーへ配信する", via: "メッセージの発行" },
    ],
    response: "クライアントには、データベースへのコミット後に応答します。メッセージの発行は非同期で行われ、障害から復旧した後に追いつきます。",
  },
  notes: [
    "アウトボックスは、データベースの更新とメッセージ発行を「両方成功するか、どちらも起きないか」にそろえるのではなく、「更新が確定したメッセージは、後で必ず発行される」ようにする方式です。そのため、メッセージはコミットの直後ではなく少し遅れて届きます。",
    "配信は at-least-once です。リレーが発行した後、送信済みを記録する前にクラッシュすると、再起動後に同じメッセージを再び発行します。コンシューマーは冪等に作るか、メッセージ ID で重複を除きます。Service Bus の重複検出は、設定した履歴期間内のメッセージ ID を対象にするため、それだけに頼らないでください。",
    "イベントに TTL を設定している場合、発行される前に期限が切れるとイベントが失われます。リレーの遅れ（未処理のバックログ）を監視してください。順序が保証されるのは、同じ論理パーティション内だけです。",
    "データストアがトランザクションで複数の項目を書けない場合や、メッセージの遅延が許されない場合は、このパターンは向きません。1 つのトランザクションで複数のサービスをまたぐ整合性が必要な場合は、別の方法が必要です。",
    <>関連パターン：複数のサービスにまたがる処理を調整する<a href="#/patterns/saga">サガ</a>、取り消しの処理を行う<a href="#/patterns/compensating-transaction">補償トランザクション</a>、発行したメッセージを配る<a href="#/patterns/publisher-subscriber">パブリッシャー/サブスクライバー</a>、状態をイベントとして保存する<a href="#/patterns/event-sourcing">イベント ソーシング</a>。</>,
    "デモの件数、順序、障害のタイミングは説明用の仮想値で、Azure サービスの実測値ではありません。",
  ],
  references: [
    { label: "Microsoft Learn: Azure Cosmos DB を使用してトランザクション送信トレイ パターンを実装する", url: "https://learn.microsoft.com/ja-jp/azure/architecture/databases/guide/transactional-out-box-cosmos" },
    { label: "Microsoft Learn: 重複メッセージ検出の Azure Service Bus", url: "https://learn.microsoft.com/ja-jp/azure/service-bus-messaging/duplicate-detection" },
    { label: "Microsoft Learn: 変更フィードを操作する", url: "https://learn.microsoft.com/ja-jp/azure/cosmos-db/change-feed" },
  ],
  english: {
    summary: "Save the state change and a record of the message to send in the same transaction, then let a separate relay publish the message later. This prevents inconsistency between a database update and a message publish.",
    objectives: [
      "See that updating the database and publishing a message separately can lose the message after a crash or a broker outage in between.",
      "See that putting the state change and the outbox record in one transaction guarantees the message is published later.",
      "Understand why relay retries can deliver duplicates (at-least-once) and why consumers need to be idempotent.",
    ],
    architecture: {
      description: "The app writes the state change and the outbox event to the same logical partition of Azure Cosmos DB in a transactional batch. A relay that reads the change feed, using the Azure Cosmos DB trigger for Azure Functions (or the change feed processor), publishes the events to Azure Service Bus. Delivery is at-least-once, so consumers must handle duplicates.",
      nodes: [
        { name: "Client", role: "Sends a request such as placing an order" },
        { ...azureServices.cosmosDb, role: "Stores the order state and the outbox event in the same logical partition in a transactional batch", via: "One transaction" },
        { ...azureServices.functions, role: "Runs as the relay that reads events from the change feed and publishes them to Service Bus", via: "Change feed" },
        { ...azureServices.serviceBus, role: "Receives the events and delivers them to consumers", via: "Message publish" },
      ],
      response: "The client gets a response after the database commit. Publishing happens asynchronously and catches up after a failure recovers.",
    },
    notes: [
      "The outbox does not make the database update and the publish succeed or fail together. It makes sure that a message whose update was committed is published later. The message therefore arrives a little after the commit, not immediately.",
      "Delivery is at-least-once. If the relay crashes after publishing but before recording the message as sent, it publishes the same message again after a restart. Make consumers idempotent, or drop duplicates by message ID. Service Bus duplicate detection covers only message IDs within the configured history window, so do not rely on it alone.",
      "If you set a TTL on events and one expires before it is published, the event is lost. Monitor the relay lag (the unprocessed backlog). Ordering is guaranteed only within a logical partition.",
      "The pattern is a poor fit if the data store cannot write several items in a transaction or if message delay is unacceptable. If you need consistency across several services in one transaction, you need another approach.",
      <>Related patterns: <a href="#/patterns/saga">Saga</a> coordinates work across services; <a href="#/patterns/compensating-transaction">Compensating Transaction</a> undoes completed work; <a href="#/patterns/publisher-subscriber">Publisher/Subscriber</a> distributes the published messages; <a href="#/patterns/event-sourcing">Event Sourcing</a> stores state as events.</>,
      "Counts, ordering, and failure timing in the demo are virtual values for explanation, not Azure service measurements.",
    ],
    references: [
      { label: "Microsoft Learn: Implement the Transactional Outbox Pattern by Using Azure Cosmos DB", url: "https://learn.microsoft.com/en-us/azure/architecture/databases/guide/transactional-out-box-cosmos" },
      { label: "Microsoft Learn: Azure Service Bus duplicate message detection", url: "https://learn.microsoft.com/en-us/azure/service-bus-messaging/duplicate-detection" },
      { label: "Microsoft Learn: Work with the Change Feed", url: "https://learn.microsoft.com/en-us/azure/cosmos-db/change-feed" },
    ],
  },
} satisfies Pattern;
