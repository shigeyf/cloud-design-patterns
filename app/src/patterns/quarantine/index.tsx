import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const quarantinePattern = {
  id: "quarantine",
  englishTitle: "Quarantine",
  title: "検疫",
  category: "Configuration & Access",
  wave: 6,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.QuarantineDemo),
  summary: "外部から届いたファイルやパッケージ、コンテナー イメージを、いったん隔離して検査し、基準を満たしたものだけを信頼済みの領域へ昇格して使います。",
  objectives: [
    "外部の成果物を直接取り込む場合と、隔離して検査してから昇格する場合で、同じ成果物の列のうち感染したものがどこまで使われるかを比べる。",
    "検査で見つけられない感染や、問題がないときの待ち時間など、このパターンだけでは解決しない点を確認する。",
  ],
  architecture: {
    description: "外部から届いた成果物は、まず Azure Blob Storage の検疫用コンテナーに置かれます。Microsoft Defender for Cloud のマルウェア スキャンが検査し、結果に応じて、問題のないものだけを信頼済みの領域へ昇格します。コンテナー イメージは、Azure Container Registry の信頼済みレジストリへ昇格して使います。",
    nodes: [
      { ...azureServices.storageAccounts, role: "届いた成果物を検疫用コンテナーに隔離し、検査が終わるまで利用側に使わせない" },
      { ...azureServices.defenderForCloud, role: "格納された成果物のマルウェアを検査し、結果を残す", via: "検査と結果の記録" },
      { ...azureServices.containerRegistry, role: "検査に通ったコンテナー イメージだけを信頼済みレジストリに保管する", via: "検査に通ったものの昇格" },
    ],
    response: "検査に通った成果物だけが信頼済みの領域に入り、感染が見つかったものは隔離されたまま利用されません。",
  },
  notes: [
    "検疫のあいだ、利用側は成果物をすぐに使えません。問題がないときも待ち時間が生じるので、許容できる遅延を決めておきます。",
    "検査は既知の手口に基づくため、届いた時点で見つけられない脅威は通過し得ます。出所、検査結果、利用先の記録を残し、検出の定義の更新後に再検査して取り戻せるようにします。",
    "Defender for Storage のアップロード時のマルウェア スキャンはほぼリアルタイムですが、アップロードからスキャンまでの間があります。利用側は、スキャン結果を確認してから使うようにします。",
    "検疫用の領域は、信頼済みの領域とは別のストレージやレジストリに分け、利用側からは検疫用のアクセスを与えません。",
    "届く成果物が少なく、提供元が十分に信頼でき、署名の検証などで足りる場合は、不要なこともあります。検査の費用と待ち時間に見合うかを確認します。",
    <>入口での検査は<a href="#/patterns/gatekeeper">ゲートキーパー</a>、外部のユーザーの認証は<a href="#/patterns/federated-identity">フェデレーション ID</a>、クライアントが直接アップロードする方法は<a href="#/patterns/valet-key">バレット キー</a>も参照してください。</>,
    "デモの成果物の数や検出の結果は、2つの方式を比べるための仮想的な数値です。Azure サービスの実測値や検出の保証ではありません。",
  ],
  references: [
    { label: "Microsoft Learn: 検疫パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/quarantine" },
    { label: "Microsoft Learn: Microsoft Defender for Cloud のマルウェア スキャン", url: "https://learn.microsoft.com/ja-jp/azure/defender-for-cloud/introduction-malware-scanning" },
    { label: "Microsoft Learn: Azure Container Registry の概要", url: "https://learn.microsoft.com/ja-jp/azure/container-registry/container-registry-intro" },
  ],
  english: {
    summary: "Isolate files, packages, or container images that arrive from outside and scan them, and promote only those that meet the criteria to a trusted area before they are used.",
    objectives: [
      "Compare how many infected artifacts are used, for the same sequence of artifacts, when external artifacts are taken in directly and when they are isolated, scanned, and then promoted.",
      "See what the pattern alone does not solve: infections a scan cannot find, and the waiting time when nothing is wrong.",
    ],
    architecture: {
      description: "Artifacts that arrive from outside are first placed in a quarantine container in Azure Blob Storage. Malware scanning in Microsoft Defender for Cloud scans them, and only those that are clean are promoted to the trusted area. Container images are promoted to a trusted registry in Azure Container Registry before they are used.",
      nodes: [
        { ...azureServices.storageAccounts, role: "Isolates arriving artifacts in a quarantine container and keeps consumers from using them until the scan finishes" },
        { ...azureServices.defenderForCloud, role: "Scans the stored artifacts for malware and records the result", via: "Scanning and recording the result" },
        { ...azureServices.containerRegistry, role: "Stores only the container images that passed the scan in a trusted registry", via: "Promoting what passed the scan" },
      ],
      response: "Only artifacts that pass the scan enter the trusted area, and those found infected stay isolated and are not used.",
    },
    notes: [
      "While an artifact is in quarantine, consumers cannot use it right away. Even when nothing is wrong there is a wait, so decide how much delay is acceptable.",
      "Scans rely on known techniques, so a threat that cannot be found on arrival can get through. Keep a record of provenance, scan results, and consumers, and scan again after the detection definitions update so you can pull it back.",
      "On-upload malware scanning in Defender for Storage is near real time, but there is a gap between upload and scan. Have consumers check the scan result before using an artifact.",
      "Keep the quarantine area in storage or a registry separate from the trusted area, and give consumers no access to the quarantine area.",
      "It may be unnecessary when few artifacts arrive, the source is sufficiently trusted, and signature verification is enough. Check that it is worth the scanning cost and the waiting time.",
      <>See also <a href="#/patterns/gatekeeper">Gatekeeper</a> for checking at the front door, <a href="#/patterns/federated-identity">Federated Identity</a> for authenticating external users, and <a href="#/patterns/valet-key">Valet Key</a> for clients that upload directly.</>,
      "The artifact counts and scan results in the demo are virtual numbers for comparing the two approaches, not Azure measurements or a guarantee of detection.",
    ],
    references: [
      { label: "Microsoft Learn: Quarantine pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/quarantine" },
      { label: "Microsoft Learn: Malware scanning in Microsoft Defender for Cloud", url: "https://learn.microsoft.com/en-us/azure/defender-for-cloud/introduction-malware-scanning" },
      { label: "Microsoft Learn: Introduction to Azure Container Registry", url: "https://learn.microsoft.com/en-us/azure/container-registry/container-registry-intro" },
    ],
  },
} satisfies Pattern;
