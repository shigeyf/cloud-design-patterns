import type { CSSProperties } from "react";
import "./flow-particles.css";

export type FlowPoint = readonly [number, number];
export type FlowDirection = "request" | "response";

export function routePath(points: readonly FlowPoint[]) {
  return points.map(([x, y], index) => `${index ? "L" : "M"}${x} ${y}`).join(" ");
}

export function flowPoints(points: readonly FlowPoint[], direction: FlowDirection = "request"): readonly FlowPoint[] {
  return direction === "response" ? [...points].reverse() : points;
}

export function FlowParticles({ count = 1, points, direction = "request", tone, timing, className, radius = 7, paused = false }: {
  count?: number;
  points: readonly FlowPoint[];
  direction?: FlowDirection;
  tone: "good" | "wait" | "bad";
  timing?: { duration?: number; delay?: number; stagger?: number };
  className?: string;
  radius?: number;
  paused?: boolean;
}) {
  if (points.length < 2) throw new RangeError("A flow route requires at least two points");
  const ordered = flowPoints(points, direction);
  const normalized = Array.from({ length: 4 }, (_, index) => ordered[Math.min(index, ordered.length - 1)]);
  const coordinates = Object.fromEntries(normalized.flatMap(([x, y], index) => [
    [`--x${index}`, `${x}px`], [`--y${index}`, `${y}px`],
  ]));
  return Array.from({ length: Math.max(0, Math.floor(count)) }, (_, index) => (
    <circle className={`particle ${tone}${className ? ` ${className}` : ""}`} key={index} r={radius}
      data-flow-particle={direction}
      style={{
        ...coordinates,
        "--flow-path": `path("${routePath(ordered)}")`,
        animationDelay: `${(timing?.delay ?? 0) + index * (timing?.stagger ?? 65)}ms`,
        animationDuration: timing?.duration === undefined ? undefined : `${timing.duration}ms`,
        animationPlayState: paused ? "paused" : undefined,
      } as CSSProperties} />
  ));
}
