import "./isometric-node.css";

type Point = readonly [number, number];

export function IsometricBlock({ u, v, z, width, depth, height }: {
  u: number;
  v: number;
  z: number;
  width: number;
  depth: number;
  height: number;
}) {
  // The ground-plane axes slope in opposite directions; height lifts the top face.
  const project = (x: number, y: number): Point => [x - y, (x + y) / 2 - z - height];
  const lower = ([x, y]: Point): Point => [x, y + height];
  const back = project(u, v);
  const right = project(u + width, v);
  const front = project(u + width, v + depth);
  const left = project(u, v + depth);

  return (
    <g className="iso-solid">
      <polygon className="iso-front" points={[left, front, lower(front), lower(left)].join(" ")} />
      <polygon className="iso-side" points={[front, right, lower(right), lower(front)].join(" ")} />
      <polygon className="iso-top" points={[back, right, front, left].join(" ")} />
    </g>
  );
}

export function IsometricNode({ x, y, kind, scale = 1, state }: {
  x: number;
  y: number;
  kind: "caller" | "gateway" | "server" | "queue" | "pool";
  scale?: number;
  state?: "good" | "wait" | "bad";
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} className="iso-node" data-kind={kind} data-state={state} aria-hidden="true">
      <g className="iso-base">
        <IsometricBlock u={-22} v={-22} z={0} width={44} depth={44} height={6} />
      </g>
      {kind === "caller" && <>
        <IsometricBlock u={-4} v={-12} z={6} width={8} depth={13} height={10} />
        <IsometricBlock u={-16} v={-15} z={16} width={32} depth={5} height={28} />
        <g transform="matrix(1 .5 0 1 -6 -57)">
          <rect x="3" y="3" width="26" height="21" rx="2" className="iso-panel" />
          <path d="M8 9l4 4-4 4m8 0h6" className="iso-mark" />
        </g>
        <IsometricBlock u={-15} v={3} z={6} width={30} depth={14} height={3} />
      </>}
      {kind === "gateway" && <>
        <IsometricBlock u={-17} v={-15} z={6} width={34} depth={30} height={24} />
        <g transform="matrix(1 .5 -1 .5 -2 -46)">
          <rect x="5" y="5" width="24" height="20" rx="2" className="iso-panel" />
          <path d="M10 15h14l-4-4m4 4-4 4" className="iso-mark" />
        </g>
        <path d="M-25 -22l10 5m5 2 3 1.5" className="iso-mark" />
      </>}
      {kind === "server" && [6, 16, 26].map(z => (
        <g key={z}>
          <IsometricBlock u={-17} v={-14} z={z} width={34} depth={28} height={10} />
          <g transform={`matrix(1 .5 0 1 -31 ${-11.5 - z})`}>
            <rect x="3" y="2" width="28" height="6" rx="1" className="iso-panel" />
            <path d="M8 5h1m5 0h12" className="iso-mark" />
          </g>
        </g>
      ))}
      {(kind === "queue" || kind === "pool") && [-16, -5, 6].map(u => (
        <IsometricBlock key={u} u={u} v={kind === "queue" ? -12 : -7} z={6}
          width={9} depth={kind === "queue" ? 24 : 14} height={kind === "queue" ? 12 : 22} />
      ))}
    </g>
  );
}
