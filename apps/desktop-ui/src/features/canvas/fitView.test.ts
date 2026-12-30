import { expect, test } from 'vitest';
import { fitView } from './fitView';

test('shows every box, including negative positions', () => {
  const boxes = [{ x: -300, y: -200, width: 220, height: 140 }, { x: 1460, y: 620, width: 120, height: 140 }];
  const { scale, pan } = fitView(boxes, 800, 600);
  for (const b of boxes) {
    expect(b.x * scale + pan.x).toBeGreaterThanOrEqual(0);
    expect(b.y * scale + pan.y).toBeGreaterThanOrEqual(0);
    expect((b.x + b.width) * scale + pan.x).toBeLessThanOrEqual(800);
    expect((b.y + b.height) * scale + pan.y).toBeLessThanOrEqual(600);
  }
});

test('does not zoom in on a small plan, and handles an empty one', () => {
  expect(fitView([{ x: 0, y: 0, width: 100, height: 100 }], 800, 600)).toEqual({ scale: 1, pan: { x: 350, y: 250 } });
  expect(fitView([], 800, 600)).toEqual({ scale: 1, pan: { x: 0, y: 0 } });
});

test('uses the turned size of a rotated wall', () => {
  // A 1000-long wall turned upright, stored as a wide flat box
  const { scale } = fitView([{ x: -490, y: 490, width: 1000, height: 20, rotation: 90 }], 800, 1080);
  expect(scale).toBeCloseTo(1);
});
