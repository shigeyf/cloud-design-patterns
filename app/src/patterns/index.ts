import type { Pattern } from "../app/pattern";
import { breakerPattern } from "./circuit-breaker";
import { queuePattern } from "./queue-based-load-leveling";
import { retryPattern } from "./retry";
import { competingConsumersPattern } from "./competing-consumers";
import { cacheAsidePattern } from "./cache-aside";
import { rateLimitingPattern } from "./rate-limiting";
import { throttlingPattern } from "./throttling";
import { publisherSubscriberPattern } from "./publisher-subscriber";
import { asynchronousRequestReplyPattern } from "./asynchronous-request-reply";
import { claimCheckPattern } from "./claim-check";
import { messagingBridgePattern } from "./messaging-bridge";
import { pipesAndFiltersPattern } from "./pipes-and-filters";
import { priorityQueuePattern } from "./priority-queue";
import { sequentialConvoyPattern } from "./sequential-convoy";
import { choreographyPattern } from "./choreography";
import { gatewayAggregationPattern } from "./gateway-aggregation";
import { gatewayOffloadingPattern } from "./gateway-offloading";
import { gatewayRoutingPattern } from "./gateway-routing";
import { backendsForFrontendsPattern } from "./backends-for-frontends";
import { ambassadorPattern } from "./ambassador";
import { sidecarPattern } from "./sidecar";
import { antiCorruptionLayerPattern } from "./anti-corruption-layer";
import { stranglerFigPattern } from "./strangler-fig";
import { cqrsPattern } from "./cqrs";
import { eventSourcingPattern } from "./event-sourcing";
import { indexTablePattern } from "./index-table";
import { materializedViewPattern } from "./materialized-view";
import { shardingPattern } from "./sharding";
import { compensatingTransactionPattern } from "./compensating-transaction";
import { sagaPattern } from "./saga";
import { transactionalOutboxPattern } from "./transactional-outbox";
import { bulkheadPattern } from "./bulkhead";
import { healthEndpointMonitoringPattern } from "./health-endpoint-monitoring";
import { deploymentStampsPattern } from "./deployment-stamps";
import { geodePattern } from "./geode";
import { leaderElectionPattern } from "./leader-election";
import { schedulerAgentSupervisorPattern } from "./scheduler-agent-supervisor";
import { computeResourceConsolidationPattern } from "./compute-resource-consolidation";
import { staticContentHostingPattern } from "./static-content-hosting";
import { externalConfigurationStorePattern } from "./external-configuration-store";
import { edgeWorkloadConfigurationPattern } from "./edge-workload-configuration";
import { federatedIdentityPattern } from "./federated-identity";
import { gatekeeperPattern } from "./gatekeeper";
import { quarantinePattern } from "./quarantine";
import { valetKeyPattern } from "./valet-key";

export const resiliencePatterns = ([
  retryPattern,
  breakerPattern,
  bulkheadPattern,
  throttlingPattern,
  rateLimitingPattern,
  queuePattern,
] satisfies Pattern[]).sort((left, right) => left.englishTitle.localeCompare(right.englishTitle, "en"));

export const patterns: readonly Pattern[] = [
  ...resiliencePatterns,
  competingConsumersPattern,
  cacheAsidePattern,
  publisherSubscriberPattern,
  asynchronousRequestReplyPattern,
  claimCheckPattern,
  messagingBridgePattern,
  pipesAndFiltersPattern,
  priorityQueuePattern,
  sequentialConvoyPattern,
  choreographyPattern,
  gatewayAggregationPattern,
  gatewayOffloadingPattern,
  gatewayRoutingPattern,
  backendsForFrontendsPattern,
  ambassadorPattern,
  sidecarPattern,
  antiCorruptionLayerPattern,
  stranglerFigPattern,
  cqrsPattern,
  eventSourcingPattern,
  indexTablePattern,
  materializedViewPattern,
  shardingPattern,
  compensatingTransactionPattern,
  sagaPattern,
  transactionalOutboxPattern,
  healthEndpointMonitoringPattern,
  deploymentStampsPattern,
  geodePattern,
  leaderElectionPattern,
  schedulerAgentSupervisorPattern,
  computeResourceConsolidationPattern,
  staticContentHostingPattern,
  externalConfigurationStorePattern,
  edgeWorkloadConfigurationPattern,
  federatedIdentityPattern,
  gatekeeperPattern,
  quarantinePattern,
  valetKeyPattern,
];

const byEnglishTitle = (left: Pattern, right: Pattern) => left.englishTitle.localeCompare(right.englishTitle, "en");

export type HomeGroupId = "resilience" | "messaging" | "data" | "gateway" | "reliability" | "configuration";
export type HomeGroup = { id: HomeGroupId; patterns: readonly Pattern[] };

const categoryGroup = (id: HomeGroupId, category: string, enabled: boolean): HomeGroup => ({
  id,
  patterns: enabled ? patterns.filter(pattern => pattern.category === category).sort(byEnglishTitle) : [],
});

// A group appears on the home page once its demos are reviewed; set its flag to true to publish it.
export const homeGroups: readonly HomeGroup[] = ([
  { id: "resilience", patterns: resiliencePatterns },
  categoryGroup("messaging", "Asynchronous Processing", false),
  categoryGroup("data", "Data & Consistency", false),
  categoryGroup("gateway", "API & Integration", false),
  categoryGroup("reliability", "Reliability & Placement", false),
  categoryGroup("configuration", "Configuration & Access", false),
] satisfies HomeGroup[]).filter(group => group.patterns.length > 0);
