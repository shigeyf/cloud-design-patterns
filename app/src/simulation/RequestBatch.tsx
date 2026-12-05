import "./request-batch.css";

type Tone = "neutral" | "good" | "bad" | "wait";
type Batch = { count: number; tone: Tone };

export function RequestDots({ batches, settleAfter }: { batches: readonly Batch[]; settleAfter?: 1 | 2 | 3 }) {
  return (
    <span className={`request-dots${settleAfter ? ` request-dots-settle-${settleAfter}` : ""}`} aria-hidden="true">
      {batches.flatMap(({ count, tone }, group) => Array.from({ length: count }, (_, index) =>
        <i className={`request-dot ${tone}`} key={`${group}-${index}`} />))}
    </span>
  );
}

export function RequestBatch({ batches, stage = 0, returning = false, onArrival }: {
  batches: readonly Batch[];
  stage?: 0 | 1 | 2;
  returning?: boolean;
  onArrival?: () => void;
}) {
  return (
    <div className={`request-batch request-batch-stage-${stage}${returning ? " request-batch-return" : ""}`} aria-hidden="true"
      onAnimationEnd={onArrival}>
      {batches.some(({ count }) => count > 0) && <RequestDots batches={batches} />}
    </div>
  );
}
