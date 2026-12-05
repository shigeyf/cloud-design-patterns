export type ThrottlingConfig = {
  offered: number;
  capacity: number;
};

export const defaultThrottlingConfig: ThrottlingConfig = {
  offered: 10,
  capacity: 4,
};

export function simulateThrottling({ offered, capacity }: ThrottlingConfig) {
  const admitted = Math.min(offered, capacity);
  const excess = offered - admitted;

  return {
    capacity,
    unprotected: { forwarded: offered, aboveCapacity: excess },
    protected: {
      forwarded: admitted,
      unusedCapacity: capacity - admitted,
      rejection: excess > 0 ? { count: excess, status: 429, retryAfter: 1 } : null,
    },
  };
}

export type BackendProgress = {
  pending: number;
  processed: number;
  totalProcessed: number;
  totalForwarded: number;
};

function processBackend(previous: BackendProgress, forwarded: number, capacity: number): BackendProgress {
  const available = previous.pending + forwarded;
  const processed = Math.min(available, capacity);
  return {
    pending: available - processed,
    processed,
    totalProcessed: previous.totalProcessed + processed,
    totalForwarded: previous.totalForwarded + forwarded,
  };
}

export function initialThrottlingState(config: ThrottlingConfig) {
  const admission = simulateThrottling({ ...config, offered: 0 });
  const backend: BackendProgress = { pending: 0, processed: 0, totalProcessed: 0, totalForwarded: 0 };
  return {
    ...admission,
    step: 0,
    offered: 0,
    unprotected: { ...admission.unprotected, ...backend },
    protected: { ...admission.protected, ...backend, totalRejected: 0 },
  };
}

export type ThrottlingState = ReturnType<typeof initialThrottlingState>;

export function advanceThrottling(previous: ThrottlingState, config: ThrottlingConfig, offered = config.offered): ThrottlingState {
  const admission = simulateThrottling({ ...config, offered });
  return {
    ...admission,
    step: previous.step + 1,
    offered,
    unprotected: {
      ...admission.unprotected,
      ...processBackend(previous.unprotected, admission.unprotected.forwarded, config.capacity),
    },
    protected: {
      ...admission.protected,
      ...processBackend(previous.protected, admission.protected.forwarded, config.capacity),
      totalRejected: previous.protected.totalRejected + (admission.protected.rejection?.count ?? 0),
    },
  };
}
