import { azureServices } from "../../app/azure-services";
import type { Pattern } from "../../app/pattern";

export const edgeWorkloadConfigurationPattern = {
  id: "edge-workload-configuration",
  englishTitle: "Edge Workload Configuration",
  title: "エッジワークロード構成",
  category: "Configuration & Access",
  wave: 6,
  model: "stepped",
  loadDemo: () => import("./Demo").then(module => module.EdgeConfigDemo),
  summary: "クラウドを望ましい構成の正本としつつ、エッジのデバイスに構成を保存し、接続が切れても動き続けられるようにします。",
  objectives: [
    "接続が切れたとき、処理のたびにクラウドから構成を取得する方式と、デバイスに保存した構成を使う方式を比べる。",
    "オフライン中の構成更新とデバイスの再起動で、どの版で動き、回復後にどう揃うかを確認する。",
  ],
  architecture: {
    description: "クラウド側の望ましい構成を、Azure IoT Hub のツインを通じてデバイスへ配ります。構成の版と履歴は、たとえば Azure Cosmos DB に保管します。Azure IoT Edge のデバイスは受け取った構成を保存し、接続が切れても使い続け、回復後に差分を同期して適用した版を報告します。",
    nodes: [
      { ...azureServices.cosmosDb, role: "構成の版と履歴を保管する（例）" },
      { ...azureServices.iotHub, role: "望ましい構成をデバイスやモジュールのツインとして届け、報告された版を受け取る", via: "望ましい構成の配信" },
      { ...azureServices.iotEdge, role: "構成を保存して使用し、接続の回復後に同期して適用した版を報告する", via: "構成の同期と報告" },
    ],
    response: "デバイスは接続が切れても保存した構成で処理を続け、回復後にクラウドの望ましい構成へ揃います。",
  },
  notes: [
    "オフライン中のデバイスは、クラウドで公開された新しい構成を受け取れません。その間は古い構成で動くため、古い構成で動いても安全かを設計時に確認します。",
    "デバイスが保存した構成も、クラウドの構成と同じように監査し、保護します。保存した写しが改ざんされたり、破損したりした場合の扱いも決めておきます。",
    "構成が一部のデバイスにだけ適用されると、版がばらつきます。デバイスが適用した版を報告させ、クラウド側で揃っていないデバイスを見つけられるようにします。",
    "誤った構成は多くのデバイスに影響します。段階的に展開し、検証と元の版へ戻す手順を用意します。長く切断していたデバイスに、順序どおりに適用できるかも確認します。",
    "デバイスが常に接続され、構成の更新に遅れが許されるなら、デバイスへの保存は不要です。単純な外部の構成ストアで足ります。",
    <>実行中のアプリに設定を反映するだけなら<a href="#/patterns/external-configuration-store">外部構成ストア</a>も参照してください。</>,
    "デモの処理回数や版は、2つの方式を比べるための仮想的な数値です。Azure サービスの実測値ではありません。",
  ],
  references: [
    { label: "Microsoft Learn: エッジ ワークロード構成パターン", url: "https://learn.microsoft.com/ja-jp/azure/architecture/patterns/edge-workload-configuration" },
    { label: "Microsoft Learn: Azure IoT Edge のオフライン機能", url: "https://learn.microsoft.com/ja-jp/azure/iot-edge/offline-capabilities" },
    { label: "Microsoft Learn: IoT Hub のデバイス ツイン", url: "https://learn.microsoft.com/ja-jp/azure/iot-hub/iot-hub-devguide-device-twins" },
  ],
  english: {
    summary: "Treat the cloud as the source of truth for the desired configuration while keeping it stored on the edge device, so workloads keep running when the connection drops.",
    objectives: [
      "Compare fetching configuration from the cloud on every cycle with using a configuration stored on the device when the connection is lost.",
      "See which version runs during an offline configuration update or a device reboot, and how the device converges after reconnecting.",
    ],
    architecture: {
      description: "The desired configuration in the cloud is delivered to the device through Azure IoT Hub twins. Configuration versions and history can be kept in, for example, Azure Cosmos DB. An Azure IoT Edge device stores the configuration it receives, keeps using it while disconnected, then syncs the differences after reconnecting and reports the version it applied.",
      nodes: [
        { ...azureServices.cosmosDb, role: "Stores configuration versions and history (an example)" },
        { ...azureServices.iotHub, role: "Delivers the desired configuration as device or module twin properties and receives the reported version", via: "Desired configuration delivery" },
        { ...azureServices.iotEdge, role: "Stores and uses the configuration, syncs after reconnecting, and reports the applied version", via: "Configuration sync and report" },
      ],
      response: "The device keeps working with its stored configuration while disconnected and converges on the desired cloud configuration after reconnecting.",
    },
    notes: [
      "An offline device cannot receive a new configuration published in the cloud. It keeps running on the old one in the meantime, so check at design time that running on a stale configuration is safe.",
      "Audit and protect the configuration stored on the device just like the cloud copy. Decide what happens if the stored copy is tampered with or corrupted.",
      "If a configuration is applied to only some devices, versions drift apart. Have devices report the version they applied so the cloud side can find devices that have not converged.",
      "A bad configuration can affect many devices. Roll out in stages and prepare validation and a way back to the previous version. Also check that a device that was offline for a long time can still apply updates in order.",
      "If devices are always connected and can tolerate delayed updates, storing the configuration on the device is unnecessary. A simple external configuration store is enough.",
      <>If you only need to apply settings to running apps, also see <a href="#/patterns/external-configuration-store">External Configuration Store</a>.</>,
      "Work cycle counts and versions in the demo are virtual numbers for comparing the two approaches, not Azure measurements.",
    ],
    references: [
      { label: "Microsoft Learn: Edge Workload Configuration pattern", url: "https://learn.microsoft.com/en-us/azure/architecture/patterns/edge-workload-configuration" },
      { label: "Microsoft Learn: Understand extended offline capabilities for Azure IoT Edge", url: "https://learn.microsoft.com/en-us/azure/iot-edge/offline-capabilities" },
      { label: "Microsoft Learn: Understand and use device twins in IoT Hub", url: "https://learn.microsoft.com/en-us/azure/iot-hub/iot-hub-devguide-device-twins" },
    ],
  },
} satisfies Pattern;
