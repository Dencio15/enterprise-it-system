import { Minus, Square, X } from 'lucide-react';

const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

async function getWin() {
  if (!isTauri) return null;
  const { getCurrentWindow } = await import('@tauri-apps/api/window');
  return getCurrentWindow();
}

export function TitleBar() {
  return (
    <div
      data-tauri-drag-region
      className="h-8 flex items-center justify-between px-3 bg-background select-none shrink-0"
    >
      <span
        data-tauri-drag-region
        className="text-xs font-medium text-muted-foreground"
      >
        Enterprise IT
      </span>
      <div
        className="flex items-center gap-0.5"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <button
          onClick={() => getWin().then((w) => w?.minimize())}
          className="p-1.5 rounded hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
        >
          <Minus size={12} />
        </button>
        <button
          onClick={() => getWin().then((w) => w?.toggleMaximize())}
          className="p-1.5 rounded hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
        >
          <Square size={12} />
        </button>
        <button
          onClick={() => getWin().then((w) => w?.close())}
          className="p-1.5 rounded hover:bg-destructive hover:text-destructive-foreground text-muted-foreground transition-colors"
        >
          <X size={12} />
        </button>
      </div>
    </div>
  );
}
