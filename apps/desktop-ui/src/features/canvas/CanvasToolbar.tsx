import { Minus, Plus, Maximize2, RotateCcw, Settings2 } from 'lucide-react';

interface Props {
  manageMode: boolean;
  scale: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
  onFit: () => void;
  onAddTable: () => void;
  onAddWall: () => void;
  onAddPillar: () => void;
}

export function CanvasToolbar({ manageMode, scale, onZoomIn, onZoomOut, onReset, onFit, onAddTable, onAddWall, onAddPillar }: Props) {
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 border-b border-slate-700/50 bg-[#0b1322] shrink-0 select-none">

      {/* Mode chip */}
      {manageMode ? (
        <span className="flex items-center gap-1 text-[10px] text-amber-400 bg-amber-900/20 border border-amber-700/30 px-2 py-0.5 rounded-full shrink-0">
          <Settings2 size={9} /> Editing
        </span>
      ) : (
        <span className="text-[10px] text-slate-600 shrink-0">View mode</span>
      )}

      {/* Add controls — manage mode only */}
      {manageMode && (
        <>
          <div className="w-px h-3.5 bg-slate-700/60 shrink-0" />
          <button
            onClick={onAddTable}
            className="flex items-center gap-1 px-2 py-1 text-[11px] text-slate-300 hover:text-white hover:bg-slate-700/60 rounded transition-colors"
          >
            <Plus size={10} /> Table
          </button>
          <button
            onClick={onAddWall}
            className="px-2 py-1 text-[11px] text-slate-400 hover:text-white hover:bg-slate-700/60 rounded transition-colors"
          >
            + Wall
          </button>
          <button
            onClick={onAddPillar}
            className="px-2 py-1 text-[11px] text-slate-400 hover:text-white hover:bg-slate-700/60 rounded transition-colors"
          >
            + Pillar
          </button>
        </>
      )}

      <div className="flex-1" />

      {/* Zoom controls */}
      <div className="flex items-center border border-slate-700/50 rounded overflow-hidden">
        <button
          onClick={onZoomOut}
          title="Zoom out (−)"
          className="px-2 py-1 text-slate-400 hover:bg-slate-700/50 hover:text-white transition-colors"
        >
          <Minus size={10} />
        </button>
        <span className="px-2 border-x border-slate-700/50 text-[11px] text-slate-400 font-mono min-w-[3rem] text-center">
          {Math.round(scale * 100)}%
        </span>
        <button
          onClick={onZoomIn}
          title="Zoom in (+)"
          className="px-2 py-1 text-slate-400 hover:bg-slate-700/50 hover:text-white transition-colors"
        >
          <Plus size={10} />
        </button>
      </div>

      <button
        onClick={onFit}
        title="Fit to screen (F)"
        className="flex items-center gap-1 px-2 py-1 text-[11px] text-slate-400 hover:text-white hover:bg-slate-700/50 rounded border border-slate-700/50 transition-colors"
      >
        <Maximize2 size={10} /> Fit
      </button>

      <button
        onClick={onReset}
        title="Reset view (0)"
        className="flex items-center justify-center px-2 py-1 text-[11px] text-slate-400 hover:text-white hover:bg-slate-700/50 rounded border border-slate-700/50 transition-colors"
      >
        <RotateCcw size={10} />
      </button>
    </div>
  );
}
