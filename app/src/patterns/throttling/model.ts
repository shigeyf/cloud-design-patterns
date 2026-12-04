export type ThrottlingConfig = {
  offered: number;
  capacity: number;
  windowSeconds: number;
};

export const defaultThrottlingConfig: ThrottlingConfig = {
  offered: 10,
  capacity: 4,
  windowSeconds: 1,
};

export function simulateThrottling({ offered, capacity, windowSeconds }: ThrottlingConfig) {
  const admitted = Math.min(offered, capacity);
  const excess = offered - admitted;

  return {
    capacity,
    unprotected: { forwarded: offered, aboveCapacity: excess },
    protected: {
      forwarded: admitted,
      unusedCapacity: capacity - admitted,
      rejection: excess > 0 ? { count: excess, status: 429, retryAfter: windowSeconds } : null,
    },
  };
}
