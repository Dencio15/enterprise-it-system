import type { ReactNode } from 'react';
import type { CanvasDecoration } from '@enterprise-it/shared';

export type FixtureType = CanvasDecoration['type'];

interface Fixture {
  name: string;
  width: number;
  height: number;
  color?: string;
  /** Starting text. Only fixtures that have it show a label and can be renamed. */
  label?: string;
  /** Line drawing on a 100 x 100 box, stretched to the fixture's size. */
  drawing?: ReactNode;
}

const seat = (x: number, y: number) => <rect x={x} y={y} width="18" height="18" rx="4" />;
const DOOR = <path d="M0 100V0A100 100 0 0 1 100 100" />;

export const FIXTURES: Record<FixtureType, Fixture> = {
  wall:   { name: 'Wall',   width: 200, height: 20, color: '#475569' },
  pillar: { name: 'Pillar', width: 40,  height: 40, color: '#334155' },
  'door-left':  { name: 'Door, left hinge',  width: 100, height: 100, drawing: DOOR },
  'door-right': { name: 'Door, right hinge', width: 100, height: 100, drawing: <g transform="matrix(-1 0 0 1 100 0)">{DOOR}</g> },
  'door-double': { name: 'Double door', width: 180, height: 100, drawing: <path d="M0 100V0A50 100 0 0 1 50 100A50 100 0 0 1 100 0V100" /> },
  'door-sliding': { name: 'Sliding glass door', width: 180, height: 20, drawing: <><rect width="100" height="100" className="fill-slate-900" /><path d="M0 32H56M44 68H100" className="stroke-sky-300" /></> },
  window: { name: 'Window', width: 140, height: 20, drawing: <><rect width="100" height="100" className="fill-slate-900" /><path d="M0 50H100" /></> },
  stairs: { name: 'Stairs', width: 100, height: 200, drawing: <><rect width="100" height="100" /><path d="M0 12.5H100M0 25H100M0 37.5H100M0 50H100M0 62.5H100M0 75H100M0 87.5H100M50 95V6M38 16L50 6L62 16" /></> },
  railing: { name: 'Railing', width: 200, height: 20, drawing: <path d="M0 50H100M0 20V80M12.5 20V80M25 20V80M37.5 20V80M50 20V80M62.5 20V80M75 20V80M87.5 20V80M100 20V80" /> },
  label: { name: 'Room name', width: 200, height: 40, label: 'Room name' },
  area:  { name: 'Floor or blocked area', width: 200, height: 200, color: '#1e3a5f', label: '' },
  toilet: { name: 'Toilet', width: 60, height: 80, drawing: <><rect x="15" y="2" width="70" height="24" rx="4" /><ellipse cx="50" cy="62" rx="34" ry="36" /></> },
  sink:   { name: 'Sink', width: 60, height: 60, drawing: <><rect x="2" y="2" width="96" height="96" rx="14" /><ellipse cx="50" cy="58" rx="32" ry="28" /><path d="M50 10V40" /></> },
  camera: { name: 'CCTV camera', width: 40, height: 60, drawing: <><path d="M50 30L10 98M50 30L90 98" /><rect x="22" y="2" width="56" height="38" className="fill-red-600 stroke-red-400" /></> },
  aircon: { name: 'Aircon', width: 80, height: 40, label: 'AC', drawing: <rect x="1" y="1" width="98" height="98" /> },
  counter: { name: 'Counter', width: 60, height: 200, drawing: <rect x="1" y="1" width="98" height="98" className="fill-slate-800" /> },
  cabinet: { name: 'Cabinet or lockers', width: 200, height: 60, drawing: <><rect x="1" y="1" width="98" height="98" /><path d="M20 1V99M40 1V99M60 1V99M80 1V99" /></> },
  chair: { name: 'Chair', width: 40, height: 40, drawing: <><rect x="14" y="26" width="72" height="66" rx="12" /><path d="M20 8H80" /></> },
  sofa: { name: 'Sofa', width: 180, height: 60, drawing: <><rect x="1" y="2" width="98" height="96" rx="6" className="fill-slate-800" /><path d="M8 34H92V98M8 34V98M36 34V98M64 34V98" /></> },
  tv:   { name: 'TV', width: 100, height: 20, drawing: <rect x="1" y="20" width="98" height="60" className="fill-sky-900 stroke-sky-400" /> },
  water: { name: 'Water dispenser', width: 40, height: 40, drawing: <><rect x="2" y="2" width="96" height="96" rx="10" /><circle cx="50" cy="50" r="30" className="fill-sky-500/40 stroke-sky-400" /></> },
  'smoke-detector': { name: 'Smoke detector', width: 30, height: 30, drawing: <><circle cx="50" cy="50" r="46" className="stroke-amber-300" /><circle cx="50" cy="50" r="14" className="fill-amber-300 stroke-amber-300" /></> },
  'meeting-table': { name: 'Table with 4 chairs', width: 160, height: 160, drawing: <><rect x="28" y="28" width="44" height="44" rx="3" />{seat(41, 3)}{seat(41, 79)}{seat(3, 41)}{seat(79, 41)}</> },
};

export const FIXTURE_GROUPS: { name: string; types: FixtureType[] }[] = [
  { name: 'Structure', types: ['wall', 'pillar', 'door-left', 'door-right', 'door-double', 'door-sliding', 'window', 'stairs', 'railing'] },
  { name: 'Rooms',     types: ['label', 'area', 'toilet', 'sink'] },
  { name: 'Equipment', types: ['camera', 'smoke-detector', 'aircon', 'tv', 'water', 'counter', 'cabinet', 'chair', 'sofa', 'meeting-table'] },
];

export function FixtureShape({ dec }: { dec: CanvasDecoration }) {
  // A plan saved by a newer version may hold a type this one does not know
  const fixture = FIXTURES[dec.type] as Fixture | undefined;
  const color = dec.color ?? fixture?.color;

  if (dec.type === 'pillar') {
    return (
      <div className="flex items-center justify-center w-full h-full rounded border border-slate-400/20" style={{ backgroundColor: color }}>
        <div className="w-3 h-3 rounded-sm border border-slate-400/15 bg-black/25" />
      </div>
    );
  }
  if (dec.type === 'wall') {
    return <div className="w-full h-full rounded-sm" style={{ backgroundColor: color }} />;
  }
  if (dec.type === 'area') {
    const clipPath = dec.points && `polygon(${dec.points.map(([x, y]) => `${x}% ${y}%`).join(', ')})`;
    return <div className="w-full h-full" style={{ backgroundColor: color, clipPath }} />;
  }
  return (
    <svg
      viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden
      className="block w-full h-full overflow-visible fill-none stroke-slate-400 [&_*]:[vector-effect:non-scaling-stroke]"
      strokeWidth={1.5}
    >
      {fixture?.drawing}
    </svg>
  );
}
