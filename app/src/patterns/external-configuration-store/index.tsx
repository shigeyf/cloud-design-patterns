import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const externalConfigurationStorePattern = {
  id: "external-configuration-store",
  englishTitle: "External Configuration Store",
  title: "外部構成ストア",
  category: "Configuration & Access",
  wave: 6,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.ConfigStoreDemo),
  summary: "アプリのパッケージから設定を切り離して構成ストアで管理し、再配置なしに実行中のアプリへ反映します。",
  objectives: [
    "同じ設定変更を、パッケージに設定を同梱する場合と外部の構成ストアに置く場合で比較する。",
    "誤った値を公開したとき、ビルドと再起動で直す場合と、ストアの値を戻して直す場合を比較する。",
  ],
  architecture: {
    description: "運用者は Azure App Configuration の値を更新します。Azure App Service 上のアプリは、構成プロバイダーで変更を検出し、再起動せずに新しい値を読み込みます。機密値は Azure Key Vault に置き、App Configuration には参照だけを持たせます。",
    nodes: [
      { name: "運用者", role: "設定の変更を入力する" },
      { ...azureServices.appConfiguration, role: "キーと値を版・ラベル付きで集中管理する", via: "設定の更新" },
      { ...azureServices.appService, role: "プロバイダーのライブラリで変更を検出し、実行中に設定を再読み込みする", via: "設定の取得と更新の確認" },
      { ...azureServices.keyVault, role: "パスワードなどの機密値を保管し、アプリが参照先から取得する", via: "Key Vault 参照の解決" },
    ],
    response: "アプリは再起動せずに新しい設定で動作し続けます。設定を戻したいときは、ストアの値を前の版に戻します。",
  },
  notes: [
    "構成ストアが新しい依存先になります。ストアに接続できないときに備え、起動時の既定値や最後に読み込んだ設定を使い続ける設計が必要です。",
    "ストアの変更は、更新を確認した順にインスタンスへ届きます。誤った値は広く影響するため、変更の検証や承認、版の管理、元の版に戻す手順を用意します。デモでは、最初のインスタンスで失敗に気づいて止める想定です。",
    "起動時にしか設定を読まないアプリは、ストアを更新しても反映されません。実行中の更新に対応した読み込みを実装し、確認間隔や通知を決めます。間隔を短くすると反映は早まりますが、ストアへの要求は増えます。",
    "パスワードなどの機密値は構成ストアに直接置かず、Key Vault に保管して参照します。",
    "設定が少なく、変更がアプリのリリースと同じ承認手順を必ず通る場合は、パッケージに同梱するほうが単純です。そのような場合は、このパターンを無理に導入しないでください。",
    <>設定をクラウドから配る対象が、接続が切れやすいエッジの装置なら<a href="#/patterns/edge-workload-configuration">エッジワークロード構成</a>も参照してください。</>,
    "デモの再起動回数や手順は、2つの方式を比べるための仮想的な数値です。Azure サービスの実測値ではありません。",
  ],
  references: [
    { label: "Microsoft Learn: 外部構成ストア パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/external-configuration-store" },
    { label: "Microsoft Learn: App Configuration のベスト プラクティス（構成の更新）", url: "https://learn.microsoft.com/ja-jp/azure/azure-app-configuration/howto-best-practices#configuration-refresh" },
    { label: "Microsoft Learn: Key Vault 参照を使用する", url: "https://learn.microsoft.com/ja-jp/azure/azure-app-configuration/use-key-vault-references-dotnet-core" },
  ],
  english: {
    summary: "Move settings out of the application package into a configuration store, so running apps pick up changes without a redeployment.",
    objectives: [
      "Compare the same setting change when settings are bundled in the package and when they live in an external configuration store.",
      "Compare fixing a bad value by rebuilding and restarting with fixing it by restoring the value in the store.",
    ],
    architecture: {
      description: "An operator updates a value in Azure App Configuration. The app on Azure App Service detects the change through its configuration provider and loads the new value without restarting. Secrets stay in Azure Key Vault; App Configuration holds only references to them.",
      nodes: [
        { name: "Operator", role: "Enters the setting change" },
        { ...azureServices.appConfiguration, role: "Centrally manages keys and values with versions and labels", via: "Setting update" },
        { ...azureServices.appService, role: "Detects changes through the provider library and reloads settings at run time", via: "Read settings and check for updates" },
        { ...azureServices.keyVault, role: "Stores secrets such as passwords; the app resolves them from the reference", via: "Key Vault reference resolution" },
      ],
      response: "The app keeps running with the new setting and no restart. To go back, restore the value in the store to an earlier version.",
    },
    notes: [
      "The configuration store becomes a new dependency. Plan for it being unreachable, for example by starting from defaults or keeping the last loaded settings.",
      "A store change reaches instances in the order they check for updates. A bad value can affect many of them, so validate and approve changes, keep versions, and prepare a way back. The demo assumes the failure is noticed on the first instance and stopped there.",
      "An app that reads settings only at startup does not see store updates. Implement loading that supports refresh at run time and decide on a check interval or notifications. A shorter interval picks up changes sooner but sends more requests to the store.",
      "Do not put secrets such as passwords directly in the configuration store. Keep them in Key Vault and reference them.",
      "If you have few settings and every change must pass the same approval as an app release, bundling them in the package is simpler. Do not adopt this pattern for its own sake.",
      <>If the settings go to edge devices with an unreliable connection, also see <a href="#/patterns/edge-workload-configuration">Edge Workload Configuration</a>.</>,
      "Restart counts and steps in the demo are virtual numbers for comparing the two approaches, not Azure measurements.",
    ],
    references: [
      { label: "Microsoft Learn: External Configuration Store pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/external-configuration-store" },
      { label: "Microsoft Learn: Azure App Configuration best practices (configuration refresh)", url: "https://learn.microsoft.com/en-us/azure/azure-app-configuration/howto-best-practices#configuration-refresh" },
      { label: "Microsoft Learn: Use Key Vault references", url: "https://learn.microsoft.com/en-us/azure/azure-app-configuration/use-key-vault-references-dotnet-core" },
    ],
  },
} satisfies Pattern;
