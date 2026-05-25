export interface CanvasSlot {
  id: string;
  x: number;
  y: number;
  machineId: string | null;
}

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
}

export interface CanvasDecoration {
  id: string;
  type: 'wall' | 'pillar';
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  color?: string;
  label?: string;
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
