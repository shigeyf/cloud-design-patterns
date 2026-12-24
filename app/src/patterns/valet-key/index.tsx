import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const valetKeyPattern = {
  id: "valet-key",
  englishTitle: "Valet Key",
  title: "バレットキー",
  category: "Configuration & Access",
  wave: 6,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.ValetKeyDemo),
  summary: "アプリが利用者を確認して、特定のリソースだけに使える有効期限の短いキーを発行し、クライアントがそのキーでストレージへ直接アクセスできるようにします。",
  objectives: [
    "ファイルのデータがアプリを通る方式と、限定されたキーでクライアントが直接送る方式で、アプリを通るデータ量を比べる。",
    "キーの有効期限切れと、キーの範囲を超えた操作が、それぞれどう扱われるかを確認する。",
  ],
  architecture: {
    description: "Microsoft Entra ID で利用者を認証します。Azure App Service のアプリは利用者を確認したうえで、特定のファイルだけに使える有効期限の短い共有アクセス署名（SAS）を発行します。クライアントは、その SAS を使って Azure Blob Storage へ直接アップロードします。Microsoft Entra の資格情報で署名するユーザー委任 SAS が推奨されます。",
    nodes: [
      { ...azureServices.entraId, role: "利用者を認証する" },
      { ...azureServices.appService, role: "利用者を確認し、権限と有効期限を絞った SAS を発行する（ユーザー委任 SAS を推奨）", via: "サインインとキーの要求" },
      { ...azureServices.storageAccounts, role: "SAS の権限・対象・有効期限を検証して、クライアントから直接データを受ける", via: "SAS を使った直接アクセス" },
    ],
    response: "データはクライアントからストレージへ直接届き、アプリはキーの発行だけを担当します。",
  },
  notes: [
    "漏えいした SAS は、有効期限まで持っている誰でも使えます。有効期限を短くし、権限と対象を必要最小限にし、HTTPS だけで渡します。",
    "発行したキーを有効期限の前に取り消せるかは、署名方法によって違います。取り消しが必要な場合の運用を設計時に決めます。",
    <>クライアントが直接保存するので、アプリはアップロードされた内容を転送中に検査できません。内容の検査が必要なら、保存後に検査してから使う<a href="#/patterns/quarantine">検疫</a>のような仕組みを組み合わせます。</>,
    "キーの有効期限が切れたら、クライアントが新しいキーを取得して再試行する仕組みが必要です。キーの発行にも認証と利用状況の監視が要ります。",
    "データが小さい場合や、アプリが内容を変換・検証してから保存する必要がある場合は、アプリが中継する方が単純なこともあります。",
    <>キーを発行する入口を守る方法は<a href="#/patterns/gatekeeper">ゲートキーパー</a>、外部の ID プロバイダーで利用者を確認する方法は<a href="#/patterns/federated-identity">フェデレーション ID</a>も参照してください。</>,
    "デモのデータ量や件数は、2つの方式を比べるための仮想的な数値です。Azure サービスの実測値ではありません。",
  ],
  references: [
    { label: "Microsoft Learn: バレット キー パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/valet-key" },
    { label: "Microsoft Learn: 共有アクセス署名 (SAS) を使用して Azure Storage リソースへの制限付きアクセスを付与する", url: "https://learn.microsoft.com/ja-jp/azure/storage/common/storage-sas-overview" },
    { label: "Microsoft Learn: .NET でユーザー委任 SAS を作成する", url: "https://learn.microsoft.com/ja-jp/azure/storage/blobs/storage-blob-user-delegation-sas-create-dotnet" },
  ],
  english: {
    summary: "The app verifies the user and issues a short-lived key that works only for a specific resource, so the client can access storage directly with that key.",
    objectives: [
      "Compare how much data passes through the app when it relays the file and when the client sends it directly with a limited key.",
      "See how an expired key and an operation beyond the key's scope are each handled.",
    ],
    architecture: {
      description: "Microsoft Entra ID authenticates the user. An app on Azure App Service verifies the user and issues a short-lived shared access signature (SAS) that works only for a specific file. The client uses that SAS to upload directly to Azure Blob Storage. A user delegation SAS, signed with Microsoft Entra credentials, is recommended.",
      nodes: [
        { ...azureServices.entraId, role: "Authenticates the user" },
        { ...azureServices.appService, role: "Verifies the user and issues a SAS with limited permissions and expiry (a user delegation SAS is recommended)", via: "Sign-in and key request" },
        { ...azureServices.storageAccounts, role: "Validates the SAS's permissions, target, and expiry, and receives the data straight from the client", via: "Direct access with the SAS" },
      ],
      response: "The data goes straight from the client to storage, and the app is responsible only for issuing the key.",
    },
    notes: [
      "A leaked SAS can be used by anyone who holds it until it expires. Keep the lifetime short, limit permissions and target to the minimum, and hand it out only over HTTPS.",
      "Whether an issued key can be revoked before it expires depends on how it was signed. Decide at design time how you will operate when revocation is needed.",
      <>Because the client saves directly, the app cannot inspect the uploaded content in transit. If content must be checked, combine this with something like <a href="#/patterns/quarantine">Quarantine</a>, which checks the file after it is stored and before it is used.</>,
      "When a key expires, you need a way for the client to get a new key and retry. Issuing keys also needs authentication and usage monitoring.",
      "For small data, or when the app must transform or validate the content before storing it, relaying through the app can be simpler.",
      <>See also <a href="#/patterns/gatekeeper">Gatekeeper</a> for protecting the entry point that issues keys, and <a href="#/patterns/federated-identity">Federated Identity</a> for verifying users through an external identity provider.</>,
      "Data sizes and counts in the demo are virtual numbers for comparing the two approaches, not Azure measurements.",
    ],
    references: [
      { label: "Microsoft Learn: Valet Key pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/valet-key" },
      { label: "Microsoft Learn: Grant limited access to Azure Storage resources using shared access signatures (SAS)", url: "https://learn.microsoft.com/en-us/azure/storage/common/storage-sas-overview" },
      { label: "Microsoft Learn: Create a user delegation SAS for a blob with .NET", url: "https://learn.microsoft.com/en-us/azure/storage/blobs/storage-blob-user-delegation-sas-create-dotnet" },
    ],
  },
} satisfies Pattern;
