export const backendCapacity = 4;
export const imposedRetryAfter = 2;
export const pacingRates = [1, 2, 3, backendCapacity] as const;

export type RateLimitingConfig = {
  offered: number;
  pace: typeof pacingRates[number];
  imposeCooldown: boolean;
};

export const defaultRateLimitingConfig: RateLimitingConfig = {
  offered: 10,
  pace: 3,
  imposeCooldown: false,
};

function send(count: number, capacity: number, retryAfter: number) {
  const accepted = Math.min(count, capacity);
  return {
    sent: count,
    accepted,
    rejection: count > accepted ? { count: count - accepted, status: 429, retryAfter } : null,
  };
}

export function simulateRateLimiting(config: RateLimitingConfig) {
  const cooldown = config.imposeCooldown ? imposedRetryAfter : 0;
  const frames = [];
  let directBurst: ReturnType<typeof send> | undefined;
  let time = 0;
  let backlog = config.offered;
  let resumeAt = 0;
  let queueWait = 0;

  do {
    if (time > 0) queueWait += backlog;
    const cooldownRemaining = Math.max(0, cooldown - time);
    const capacity = cooldownRemaining > 0 ? 0 : backendCapacity;
    const retryAfter = cooldownRemaining || 1;
    const direct = send(time === 0 ? config.offered : 0, capacity, retryAfter);
    directBurst ??= direct;
    const released = time < resumeAt ? 0 : Math.min(config.pace, backlog);
    const paced = send(released, capacity, retryAfter);
    if (paced.rejection) resumeAt = time + paced.rejection.retryAfter;

    // Rejected requests stay at the front of the upstream queue.
    backlog -= paced.accepted;
    frames.push({
      time,
      capacity,
      direct: {
        ...direct,
        delivered: directBurst.accepted,
        dropped: directBurst.rejection?.count ?? 0,
      },
      paced: {
        ...paced,
        backlog,
        delivered: config.offered - backlog,
        queueWait,
        resumeAt: time < resumeAt ? resumeAt : null,
      },
    });
    time++;
  } while (backlog > 0);

  return frames;
}

export type RateSnapshot = ReturnType<typeof simulateRateLimiting>[number];
