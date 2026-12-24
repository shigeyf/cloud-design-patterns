import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const leaderElectionPattern = {
  id: "leader-election",
  title: "リーダー選出",
  englishTitle: "Leader Election",
  category: "Reliability & Placement",
  wave: 5,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.LeaderElectionDemo),
  summary: "同じコードを実行する複数のインスタンスのうち 1 つだけをリーダーに選び、競合や重複を避けながら、リーダーが失敗したときは別のインスタンスに引き継ぎます。",
  objectives: [
    "調整のない構成や固定コーディネーターと、リースによるリーダー選出を、同じ障害で比較する。",
    "リースの有効期間が、切り替え時間と誤った切り替えのどちらに効くかを確認する。",
    "リースが失効しても古いリーダーは止まらないことと、その対策（リース期限の確認、リソース側の検証）を確認する。",
  ],
  architecture: {
    description: "同じジョブを持つ複数のコンテナーアプリのレプリカが、Azure Blob Storage 上の 1 つの BLOB のリースを取得しようとします。リースを取得できた 1 つだけがリーダーの処理を行い、実行中はリースを更新し続けます。リーダーが更新できなくなるとリースが失効し、ほかのレプリカが取得して引き継ぎます。リーダーシップの取得・喪失の記録は Azure Monitor に送ります。",
    nodes: [
      { ...azureServices.containerApps, role: "同じジョブを持つレプリカ。各レプリカがリースの取得を試み、取得できた 1 つだけがリーダーとして処理する" },
      { ...azureServices.storageAccounts, role: "リース対象の BLOB を置く。リースが排他的なロックとなり、保持者は同時に 1 つだけ。更新が止まるとリースが失効して引き継げる", via: "リースの取得・更新" },
      { ...azureServices.monitor, role: "リーダーの取得・喪失、リース更新の失敗、リーダー不在の時間を記録し、目標を超えたらアラートを出す", via: "リーダーシップの記録" },
    ],
    response: "Azure Blob Storage → レプリカ：リースを取得できたレプリカだけがリーダーになり、拒否されたレプリカは待機して再び取得を試みます。",
  },
  notes: [
    "リースの有効期間は、切り替えの速さと誤った切り替えのしやすさのトレードオフです。Blob リースの有効期間は 15〜60 秒か無期限で、リーダーは期限が切れる前に更新して保持し続けます。短くすると障害時に速く切り替わりますが、短い遅延でもリースを失いやすくなります。切り替え時間には、障害の検知、リースの失効、再試行、新しいリーダーの起動も含まれるため、目標を決めて試験します。",
    "リースの失効は、古いリーダーのプロセスを止めません。GC やネットワークの遅延で停止していたリーダーが復帰すると、自分のリースが失効したことを知らないまま、新しいリーダーと同時に書き込む（スプリットブレイン）可能性があります。リースの所有権を確認できないときはリーダーの処理を止め、リソース側でも古いリーダーの書き込みを拒否できるようにし（フェンシングトークンなど）、再実行される処理は冪等にします。",
    "Blob リースは、失効した後でも、ほかのクライアントが取得していなければ更新できます。失効したリースを使い続けられる場合があるため、更新の成否だけに頼らず、実行前にリースが有効かを確認する設計にします。",
    "リーダー選出に共有のミューテックス（Blob リースなど）を使うと、その外部サービスへの依存が単一障害点になります。利用できなくなると、新しいリーダーを選べません。",
    "リーダーが状態や途中結果を持つ場合は、新しいリーダーが引き継げるよう、耐久性のある保存先に保存します。リーダーはボトルネックにならないよう、調整だけを担い、作業は各インスタンスで実行できるようにします。独立した分割単位があるなら、分割単位ごとにリーダーを選びます。",
    "使わない方がよい場合: 常にリーダーとして動ける専用のプロセスがあり、失敗したら再起動すればよいとき。共有リソースへのアクセスを調整するだけなら、楽観的ロックや悲観的ロックのほうが軽量です。",
    <>独立して処理できる仕事は、リーダーを置かず<a href="#/patterns/competing-consumers">競合コンシューマー</a>で分担できます。インスタンスの異常を検知する仕組みは<a href="#/patterns/health-endpoint-monitoring">ヘルスエンドポイント監視</a>を参照してください。</>,
    "デモの 1 ステップは仮想の時間単位です。リースの長さや切り替え時間は相対的な値で、Azure での実測値や、15〜60 秒という Blob リースの長さを表すものではありません。",
  ],
  references: [
    { label: "Microsoft Learn: リーダー選出パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/leader-election" },
    { label: "Microsoft Learn: Lease Blob (REST API)", url: "https://learn.microsoft.com/ja-jp/rest/api/storageservices/lease-blob" },
    { label: "Microsoft Learn: .NET で BLOB リースを作成して管理する", url: "https://learn.microsoft.com/ja-jp/azure/storage/blobs/storage-blob-lease" },
  ],
  english: {
    summary: "Elect one of several instances running the same code as the leader to avoid conflicts and duplicated work, and let another instance take over when the leader fails.",
    objectives: [
      "Compare no coordination and a fixed coordinator with leader election by lease, under the same failure.",
      "See whether the lease duration favors fast failover or protects against false switches.",
      "See that lease expiry does not stop the old leader, and how to defend against it (checking lease expiry, validating on the resource).",
    ],
    architecture: {
      description: "Several Azure Container Apps replicas that run the same job try to acquire a lease on one blob in Azure Blob Storage. Only the replica that gets the lease performs the leader work, and it keeps renewing the lease while it runs. When the leader can no longer renew, the lease expires and another replica acquires it and takes over. Leadership acquisition and loss records go to Azure Monitor.",
      nodes: [
        { ...azureServices.containerApps, role: "Replicas that run the same job. Each tries to acquire the lease, and only the one that gets it works as the leader" },
        { ...azureServices.storageAccounts, role: "Holds the blob that is leased. The lease acts as an exclusive lock with one holder at a time. When renewals stop, the lease expires and another replica can take over", via: "Lease acquire and renew" },
        { ...azureServices.monitor, role: "Records leadership acquisition and loss, lease renewal failures and leaderless time, and alerts when a target is exceeded", via: "Leadership records" },
      ],
      response: "From Azure Blob Storage to the replicas: only the replica that gets the lease becomes the leader, and refused replicas wait and try again.",
    },
    notes: [
      "The lease duration trades fast failover against easy false switches. A blob lease lasts 15 to 60 seconds or is infinite, and the leader renews it before it expires to keep it. A shorter lease fails over faster but loses leadership more easily on a brief delay. The failover time also includes failure detection, lease expiry, retries and starting the new leader, so set a target and test it.",
      "Lease expiry does not stop the old leader's process. A leader that was paused by garbage collection or a network delay can resume without knowing its lease expired and write at the same time as the new leader (split brain). Stop leader work when ownership cannot be confirmed, let the resource reject stale leaders' writes (for example with a fencing token), and make replayed operations idempotent.",
      "A blob lease can still be renewed after it expires, as long as no other client has acquired it. Because an expired lease may remain usable, do not rely only on whether a renewal succeeds. Design for checking that the lease is valid before you act.",
      "Using a shared mutex such as a blob lease makes that external service a single point of failure. If it becomes unavailable, no new leader can be elected.",
      "If the leader holds state or partial results, store it durably so a new leader can resume. Keep the leader from becoming a bottleneck: it coordinates, while every instance can still do work. If the work splits into independent partitions, elect one leader per partition.",
      "When not to use it: a dedicated process can always act as the leader and simply be restarted when it fails, or you only need to coordinate access to a shared resource, where optimistic or pessimistic locking is lighter.",
      <>Work that can be processed independently can be shared among <a href="#/patterns/competing-consumers">competing consumers</a> without a leader. To detect unhealthy instances, see <a href="#/patterns/health-endpoint-monitoring">Health Endpoint Monitoring</a>.</>,
      "A step in the demo is a virtual unit of time. Lease durations and failover times are relative values, not Azure measurements and not the 15 to 60 seconds of a blob lease.",
    ],
    references: [
      { label: "Microsoft Learn: Leader Election pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/leader-election" },
      { label: "Microsoft Learn: Lease Blob (REST API)", url: "https://learn.microsoft.com/en-us/rest/api/storageservices/lease-blob" },
      { label: "Microsoft Learn: Create and manage blob leases with .NET", url: "https://learn.microsoft.com/en-us/azure/storage/blobs/storage-blob-lease" },
    ],
  },
} satisfies Pattern;
