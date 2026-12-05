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
  pace: backendCapacity,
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

type SenderProgress = {
  backlog: number;
  unsent: number;
  delivered: number;
  totalSent: number;
  totalRejected: number;
  resumeAt: number | null;
  completedAt: number | null;
  queueWait: number;
};

function advanceSender(previous: SenderProgress, limit: number, capacity: number, time: number, retryAfter: number) {
  const paused = previous.resumeAt !== null && time < previous.resumeAt;
  const response = send(paused ? 0 : Math.min(limit, previous.backlog), capacity, retryAfter);
  const backlog = previous.backlog - response.accepted;
  return {
    ...response,
    backlog,
    unsent: Math.max(0, previous.unsent - response.sent),
    delivered: previous.delivered + response.accepted,
    totalSent: previous.totalSent + response.sent,
    totalRejected: previous.totalRejected + (response.rejection?.count ?? 0),
    resumeAt: response.rejection ? time + response.rejection.retryAfter : paused ? previous.resumeAt : null,
    completedAt: backlog === 0 ? previous.completedAt ?? time : null,
    queueWait: previous.queueWait + (time > 0 ? previous.backlog : 0),
  };
}

export function simulateRateLimiting(config: RateLimitingConfig) {
  const cooldown = config.imposeCooldown ? imposedRetryAfter : 0;
  const initial: SenderProgress = {
    backlog: config.offered, unsent: config.offered, delivered: 0, totalSent: 0, totalRejected: 0,
    resumeAt: null, completedAt: null, queueWait: 0,
  };
  const frames = [];
  let time = 0;
  let direct = initial;
  let paced = initial;

  do {
    const cooldownRemaining = Math.max(0, cooldown - time);
    const capacity = cooldownRemaining > 0 ? 0 : backendCapacity;
    const retryAfter = cooldownRemaining || 1;
    const directFrame = advanceSender(direct, direct.backlog, capacity, time, retryAfter);
    const pacedFrame = advanceSender(paced, config.pace, capacity, time, retryAfter);
    frames.push({ time, capacity, direct: directFrame, paced: pacedFrame });
    direct = directFrame;
    paced = pacedFrame;
    time++;
  } while (direct.backlog > 0 || paced.backlog > 0);

  return frames;
}

export type RateSnapshot = ReturnType<typeof simulateRateLimiting>[number];

export function rateQueueDuringPlayback(sender: RateSnapshot["paced"], received: boolean, responseReturned: boolean) {
  const rejected = sender.rejection?.count ?? 0;
  const unsent = received ? sender.unsent : 0;
  const retrying = received ? sender.backlog - sender.unsent - (responseReturned ? 0 : rejected) : 0;
  return { unsent, retrying, queued: unsent + retrying };
}
