export function FlowParticles({ count = 1, points, tone, timing }: {
  count?: number;
  points: readonly (readonly [number, number])[];
  tone: "good" | "wait" | "bad";
  timing?: { duration: number; stagger: number };
}) {
  const normalized = Array.from({ length: 4 }, (_, index) => points[Math.min(index, points.length - 1)]);
  return Array.from({ length: Math.min(count, 4) }, (_, index) => (
    <circle className={`particle ${tone}`} key={index} r="7"
      style={{
        animationDelay: `${index * (timing?.stagger ?? 65)}ms`,
        animationDuration: timing && `${timing.duration}ms`,
        "--x0": `${normalized[0][0]}px`, "--y0": `${normalized[0][1]}px`,
        "--x1": `${normalized[1][0]}px`, "--y1": `${normalized[1][1]}px`,
        "--x2": `${normalized[2][0]}px`, "--y2": `${normalized[2][1]}px`,
        "--x3": `${normalized[3][0]}px`, "--y3": `${normalized[3][1]}px`,
      } as React.CSSProperties} />
  ));
}
