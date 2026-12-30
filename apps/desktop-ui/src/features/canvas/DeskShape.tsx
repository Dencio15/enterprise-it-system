import type { ChairSide } from '@enterprise-it/shared';

export type DeskState = 'empty' | 'online' | 'pending' | 'offline';

const SCREEN: Record<Exclude<DeskState, 'empty'>, string> = {
  online:  'fill-emerald-400',
  pending: 'fill-amber-400',
  offline: 'fill-slate-500',
};

/** Slot is 96 x 78. The desk is drawn with its chair at the bottom, then turned to `side`. */
const TURN: Record<ChairSide, string | undefined> = {
  bottom: undefined,
  top:    'rotate(180 48 39)',
  left:   'matrix(0 1 -1 0 96 0)',
  right:  'matrix(0 -1 1 0 0 78)',
};

export function DeskShape({ side, color, state, highlight }: {
  side?: ChairSide; color: string; state: DeskState; highlight?: boolean;
}) {
  const sideways = side === 'left' || side === 'right';
  const w = sideways ? 78 : 96;
  const d = sideways ? 96 : 78;
  const screen = (w - 22) / 2;

  return (
    <svg viewBox="0 0 96 78" aria-hidden className="absolute inset-0 w-full h-full overflow-visible pointer-events-none">
      <g transform={side && TURN[side]}>
        {side && (
          <g className="fill-slate-700 stroke-slate-500">
            <rect x={w / 2 - 14} y={d - 6} width="28" height="24" rx="8" />
            <rect x={w / 2 - 12} y={d + 15} width="24" height="6" rx="3" />
          </g>
        )}
        <rect width={w} height={d} rx="4" fill={color} className={highlight ? 'stroke-blue-400' : 'stroke-slate-600'} strokeWidth={highlight ? 4 : 1} opacity={state === 'empty' && !highlight ? 0.55 : 1} />
        {/* Partition panels on the three closed sides */}
        <path d={`M1 ${d}V1H${w - 1}V${d}`} className="fill-none stroke-slate-400" strokeWidth="3" />
        {state !== 'empty' && (
          <g className={SCREEN[state]}>
            <rect x="8" y="6" width={screen} height="7" rx="1.5" />
            <rect x={14 + screen} y="6" width={screen} height="7" rx="1.5" />
          </g>
        )}
      </g>
    </svg>
  );
}
