import type { StepModel } from "../../simulation/useSimulation";

export type Scenario = "timeTravel" | "correction" | "newView" | "snapshot";
/** `snapshotEvery` of 0 turns snapshots off. */
export type EventSourcingConfig = { scenario: Scenario; snapshotEvery: number };
export const defaultEventSourcingConfig: EventSourcingConfig = { scenario: "timeTravel", snapshotEvery: 4 };

export type Operation =
  | { kind: "deposit"; amount: number }
  | { kind: "withdraw"; amount: number }
  | { kind: "correct"; reverses: number }
  | { kind: "asOf"; seq: number }
  | { kind: "rebuild" };

const deposit = (amount: number): Operation => ({ kind: "deposit", amount });
const withdraw = (amount: number): Operation => ({ kind: "withdraw", amount });

export const scripts: Record<Scenario, readonly Operation[]> = {
  timeTravel: [deposit(100), withdraw(30), deposit(50), withdraw(20), { kind: "asOf", seq: 2 }, { kind: "asOf", seq: 3 }],
  correction: [deposit(100), deposit(500), { kind: "correct", reverses: 2 }, deposit(50), { kind: "asOf", seq: 2 }],
  newView: [deposit(100), withdraw(30), deposit(50), withdraw(20), withdraw(10), { kind: "rebuild" }],
  snapshot: [
    deposit(100), withdraw(30), deposit(50), withdraw(20), deposit(10), withdraw(5), deposit(40), withdraw(15), { kind: "asOf", seq: 7 },
  ],
};

export type DomainEvent = { seq: number; type: "deposited" | "withdrawn" | "corrected"; delta: number; reverses?: number };
export type Snapshot = { seq: number; balance: number };
/** Events with `from < seq <= to` were replayed on top of the state at `from`. */
export type Replay = { from: number; to: number };

export type OverwriteOutcome = { kind: "updated"; before: number; after: number } | { kind: "unavailable" };
export type SourcedOutcome =
  | { kind: "appended"; event: DomainEvent; replay: Replay; snapshot: boolean }
  | { kind: "answered"; seq: number; balance: number; replay: Replay }
  | { kind: "rebuilt"; totalWithdrawn: number; replay: Replay };

export type EventSourcingState = {
  step: number;
  total: number;
  balance: number;
  events: readonly DomainEvent[];
  snapshots: readonly Snapshot[];
  /** Questions about the past (a balance at a point in time, or a new aggregate over all changes). */
  asked: number;
  replayed: number;
  last: { operation: Operation; overwrite: OverwriteOutcome; sourced: SourcedOutcome } | null;
};

export const replayedCount = ({ from, to }: Replay) => to - from;

/** Rebuilds the balance after `upTo` events, starting from the latest snapshot at or before that point. */
export function replayTo(events: readonly DomainEvent[], snapshots: readonly Snapshot[], upTo: number) {
  const base = snapshots.filter(snapshot => snapshot.seq <= upTo).at(-1) ?? { seq: 0, balance: 0 };
  const balance = events
    .filter(event => event.seq > base.seq && event.seq <= upTo)
    .reduce((sum, event) => sum + event.delta, base.balance);
  return { balance, replay: { from: base.seq, to: upTo } };
}

type Command = Extract<Operation, { kind: "deposit" | "withdraw" | "correct" }>;

function toEvent(command: Command, seq: number, events: readonly DomainEvent[]): DomainEvent | null {
  switch (command.kind) {
    case "deposit": return { seq, type: "deposited", delta: command.amount };
    case "withdraw": return { seq, type: "withdrawn", delta: -command.amount };
    case "correct": {
      const target = events.find(event => event.seq === command.reverses);
      return target ? { seq, type: "corrected", delta: -target.delta, reverses: target.seq } : null;
    }
  }
}

export const eventSourcingModel: StepModel<EventSourcingConfig, EventSourcingState> = {
  initial: ({ scenario }) => ({
    step: 0, total: scripts[scenario].length, balance: 0, events: [], snapshots: [], asked: 0, replayed: 0, last: null,
  }),
  isComplete: state => state.step >= state.total,
  advance(previous, { scenario, snapshotEvery }) {
    const operation = scripts[scenario][previous.step];
    if (!operation) return previous;
    const { events, snapshots } = previous;
    const progress = { step: previous.step + 1, total: previous.total };

    if (operation.kind === "asOf" || operation.kind === "rebuild") {
      const unavailable: OverwriteOutcome = { kind: "unavailable" };
      const asked = previous.asked + 1;
      if (operation.kind === "asOf") {
        const { balance, replay } = replayTo(events, snapshots, operation.seq);
        return {
          ...previous, ...progress, asked, replayed: previous.replayed + replayedCount(replay),
          last: { operation, overwrite: unavailable, sourced: { kind: "answered", seq: operation.seq, balance, replay } },
        };
      }
      const replay = { from: 0, to: events.length };
      const totalWithdrawn = events.filter(item => item.type === "withdrawn").reduce((sum, item) => sum - item.delta, 0);
      return {
        ...previous, ...progress, asked, replayed: previous.replayed + replayedCount(replay),
        last: { operation, overwrite: unavailable, sourced: { kind: "rebuilt", totalWithdrawn, replay } },
      };
    }

    const event = toEvent(operation, events.length + 1, events);
    if (!event) return previous;
    const loaded = replayTo(events, snapshots, events.length);
    const snapshot = snapshotEvery > 0 && event.seq % snapshotEvery === 0;
    return {
      ...progress,
      balance: previous.balance + event.delta,
      events: [...events, event],
      snapshots: snapshot ? [...snapshots, { seq: event.seq, balance: loaded.balance + event.delta }] : snapshots,
      asked: previous.asked,
      replayed: previous.replayed + replayedCount(loaded.replay),
      last: {
        operation,
        overwrite: { kind: "updated", before: previous.balance, after: previous.balance + event.delta },
        sourced: { kind: "appended", event, replay: loaded.replay, snapshot },
      },
    };
  },
};
