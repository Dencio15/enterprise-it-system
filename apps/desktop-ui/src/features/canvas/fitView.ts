interface Box { x: number; y: number; width: number; height: number; rotation?: number | null }

export const MIN_SCALE = 0.1;
const PAD = 40;

/** Edges of a box after it is turned around its center. */
function edges({ x, y, width, height, rotation }: Box) {
  const a = (rotation ?? 0) * Math.PI / 180;
  const w = Math.abs(width * Math.cos(a)) + Math.abs(height * Math.sin(a));
  const h = Math.abs(width * Math.sin(a)) + Math.abs(height * Math.cos(a));
  const cx = x + width / 2, cy = y + height / 2;
  return { left: cx - w / 2, top: cy - h / 2, right: cx + w / 2, bottom: cy + h / 2 };
}

/** Scale and pan that center every box in the view, never zooming in past 100%. */
export function fitView(boxes: Box[], viewW: number, viewH: number) {
  if (boxes.length === 0) return { scale: 1, pan: { x: 0, y: 0 } };
  const all    = boxes.map(edges);
  const left   = Math.min(...all.map((e) => e.left));
  const top    = Math.min(...all.map((e) => e.top));
  const width  = Math.max(...all.map((e) => e.right)) - left;
  const height = Math.max(...all.map((e) => e.bottom)) - top;
  const scale  = Math.min(1, Math.max(MIN_SCALE, Math.min((viewW - PAD * 2) / width, (viewH - PAD * 2) / height)));
  return {
    scale,
    pan: { x: (viewW - width * scale) / 2 - left * scale, y: (viewH - height * scale) / 2 - top * scale },
  };
}
