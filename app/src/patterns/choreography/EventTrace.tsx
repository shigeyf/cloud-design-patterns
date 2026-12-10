import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useId } from "react";
import { eventSource } from "./model";
import type { LogEntry } from "./model";
import type { ChoreographyText } from "./copy";

const visibleEntries = 8;

export function EventTrace({ log, orders, filter, onFilter, text }: {
  log: readonly LogEntry[]; orders: number; filter: number | null; onFilter(order: number | null): void; text: ChoreographyText;
}) {
  const selectId = useId();
  const matching = filter === null ? log : log.filter(entry => entry.order === filter);
  const entries = matching.slice(-visibleEntries);
  return (
    <Card as="figure" className="panel choreo-trace">
      <figcaption>
        <strong>{text.traceTitle}</strong>
        <span className="muted">{text.traceHelp}</span>
      </figcaption>
      <div className="field">
        <Label htmlFor={selectId}>{text.traceFilter}</Label>
        <NativeSelect id={selectId} value={filter === null ? "all" : String(filter)}
          onChange={event => onFilter(event.currentTarget.value === "all" ? null : Number(event.currentTarget.value))}>
          <NativeSelectOption value="all">{text.traceAll}</NativeSelectOption>
          {Array.from({ length: orders }, (_, index) => index + 1).map(order => (
            <NativeSelectOption key={order} value={order}>{text.traceOption(order)}</NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      {entries.length > 0 ? <>
        <ol className="choreo-log" role="list">
          {entries.map(({ step, order, kind, target }) => (
            <li key={`${step}-${order}-${kind}`}>
              <span className="choreo-log-step">{text.stepLabel(step)}</span>
              <code>order-{order}</code>
              {kind === "held"
                ? <span className="wait">{text.held}</span>
                : <>
                  <strong>{kind}</strong>
                  <span className="muted">{text.services[eventSource[kind]]} → {target ? text.services[target] : text.noSubscriber}</span>
                </>}
            </li>
          ))}
        </ol>
        {matching.length > visibleEntries && <span className="muted">{text.traceLatest}</span>}
      </> : <p className="muted">{text.traceEmpty}</p>}
    </Card>
  );
}
