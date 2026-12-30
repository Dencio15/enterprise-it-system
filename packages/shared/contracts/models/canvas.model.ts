export interface CanvasSlot {
  id: string;
  x: number;
  y: number;
  machineId: string | null;
}

/** Horizontal tables use top or bottom, vertical ones left or right. */
export type ChairSide = 'top' | 'bottom' | 'left' | 'right';

export interface CanvasRoom {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  slots: CanvasSlot[];
  orientation?: 'horizontal' | 'vertical';
  /** Side the chairs are on. Without it no chairs are drawn. */
  chairs?: ChairSide;
  rotation?: number;
  /** Size of every desk at this table. Without it desks are 96 x 78. */
  desk?: { width: number; height: number };
}

export interface CanvasDecoration {
  id: string;
  type:
    | 'wall' | 'pillar' | 'door-left' | 'door-right' | 'door-double' | 'door-sliding'
    | 'window' | 'stairs' | 'railing'
    | 'label' | 'area' | 'toilet' | 'sink'
    | 'camera' | 'aircon' | 'counter' | 'cabinet' | 'chair' | 'meeting-table'
    | 'sofa' | 'tv' | 'water' | 'smoke-detector';
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  color?: string;
  label?: string;
  /** Outline of an area as percentages of its box. Without it the area is a rectangle. */
  points?: [number, number][];
}

export interface CanvasData {
  rooms: CanvasRoom[];
  decorations?: CanvasDecoration[];
}

export interface CanvasLayoutDto {
  id: string;
  department: string;
  floor: number;
  layoutJson: string;
  updatedAt: string;
}
