import { toast as placementToast } from 'sonner';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useCallback, useEffect, useRef, useState } from 'react';
import { request } from '@/lib/api-client';
import { DndContext, DragOverlay, useDraggable, useDroppable, type DragEndEvent } from '@dnd-kit/core';
import { useQueryClient } from '@tanstack/react-query';
import {
  Monitor, Plus, Trash2, GripVertical, Cpu, MemoryStick, HardDrive,
  ArrowUp, ArrowDown, ChevronDown, User, RotateCw, Ellipsis, Lock, LockOpen,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { CanvasData, CanvasDecoration, CanvasRoom, ChairSide, CanvasSlot, Machine, MachineStatus } from '@enterprise-it/shared';
import { useMachineStore } from '@/store/machineStore';
import { useMachineSubscription } from '@/features/machines/useMachineSubscription';
import { useAuthStore } from '@/store/authStore';
import { AssignDialog } from './AssignDialog';
import { UnassignDialog } from './UnassignDialog';
import { AddTableDialog, type AddTableConfig } from './AddTableDialog';
import { MachinePool } from './MachinePool';
import { fitView, MIN_SCALE } from './fitView';
import { DeskShape, type DeskState } from './DeskShape';
import { FIXTURES, FIXTURE_GROUPS, FixtureShape, type FixtureType } from './fixtures';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { v4 as uuid } from 'uuid';

// ── Layout constants ──────────────────────────────────────────────────────────
const DESK      = { width: 96, height: 78 };
const SLOT_GAP  = 8;
const T_PAD     = 10;   // table inner padding
const T_HEAD    = 32;   // table header height
const GRID      = 20;   // snap grid size in px

const snap   = (v: number) => Math.round(v / GRID) * GRID;
const snapUp = (v: number) => Math.ceil(v  / GRID) * GRID;

function calcTableDims(count: number, orientation: 'horizontal' | 'vertical', desk = DESK) {
  if (count === 0) return { width: snapUp(130), height: snapUp(T_HEAD + T_PAD * 2 + 24) };
  return orientation === 'horizontal'
    ? { width:  snapUp(T_PAD * 2 + count * desk.width + Math.max(0, count - 1) * SLOT_GAP),
        height: snapUp(T_HEAD + T_PAD * 2 + desk.height) }
    : { width:  snapUp(T_PAD * 2 + desk.width),
        height: snapUp(T_HEAD + T_PAD + count * desk.height + Math.max(0, count - 1) * SLOT_GAP + T_PAD) };
}

function calcSlotPositions(count: number, orientation: 'horizontal' | 'vertical', desk = DESK) {
  return Array.from({ length: count }, (_, i) => ({
    x: orientation === 'horizontal' ? T_PAD + i * (desk.width + SLOT_GAP) : T_PAD,
    y: orientation === 'vertical'   ? T_PAD + i * (desk.height + SLOT_GAP) : T_PAD,
  }));
}

function defaultChairs(orientation: 'horizontal' | 'vertical'): ChairSide {
  return orientation === 'horizontal' ? 'bottom' : 'left';
}

function reflowSlots(slots: CanvasSlot[], orientation: 'horizontal' | 'vertical', desk = DESK): CanvasSlot[] {
  const positions = calcSlotPositions(slots.length, orientation, desk);
  return slots.map((s, i) => ({ ...s, x: positions[i].x, y: positions[i].y }));
}

// ── Types ─────────────────────────────────────────────────────────────────────
interface Props {
  layoutId: string;
  data: CanvasData;
  machines: Machine[];
  manageMode: boolean;
  onSave: (newData: CanvasData) => void;
  onAssigned?: (hostname: string, roomName: string, action?: 'assign' | 'unassign') => void;
  globalPlacedIds?: Set<string>;
  /** Jump to this PC and make it glow. */
  findMachineId?: string | null;
}

interface PendingAssign {
  machineId: string; hostname: string;
  roomId: string; roomName: string; slotId: string;
  sourceRoomId?: string; sourceSlotId?: string; sourceRoomName?: string;
  displacedMachineId?: string; displacedHostname?: string;
}

// ── CanvasBoard ───────────────────────────────────────────────────────────────
export function CanvasBoard({ layoutId, data, machines, manageMode, onSave, onAssigned, globalPlacedIds, findMachineId }: Props) {
  const token = useAuthStore((s) => s.token);
  const qc    = useQueryClient();

  const [rooms, setRooms]             = useState<CanvasRoom[]>(data.rooms);
  const [decorations, setDecorations] = useState<CanvasDecoration[]>(data.decorations ?? []);
  const roomsRef       = useRef(rooms);
  const decorationsRef = useRef(decorations);
  roomsRef.current       = rooms;
  decorationsRef.current = decorations;

  useEffect(() => { setRooms(data.rooms); }, [data.rooms]);
  useEffect(() => { setDecorations(data.decorations ?? []); }, [data.decorations]);

  const [scale, setScale]     = useState(1);
  const [pan, setPan]         = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const boardRef = useRef<HTMLDivElement>(null);

  const [pendingAssign, setPendingAssign]   = useState<PendingAssign | null>(null);
  const [pendingUnassign, setPendingUnassign] = useState<{
    machineId: string; hostname: string; roomId: string; slotId: string; roomName: string;
  } | null>(null);
  const [activeMachine, setActiveMachine] = useState<Machine | null>(null);
  const [slotError, setSlotError]         = useState<{ roomId: string; slotId: string } | null>(null);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [buildingLocked, setBuildingLocked] = useState(true);
  const [deleteTarget, setDeleteTarget]   = useState<CanvasRoom | null>(null);

  const saveRooms = (newRooms: CanvasRoom[]) =>
    onSave({ rooms: newRooms, decorations: decorationsRef.current });
  const saveDecos = (newDecos: CanvasDecoration[]) =>
    onSave({ rooms: roomsRef.current, decorations: newDecos });

  const machineMap = Object.fromEntries(machines.map((m) => [m.id, m]));

  // Strip `pending:` or `pending-out:` UI sentinel prefixes to get the real machineId
  const stripPrefix = (id: string | null | undefined) =>
    id?.replace(/^pending(-out)?:/, '') ?? null;

  const placedMachineIds = new Set([
    ...rooms.flatMap((r) =>
      r.slots.map((s) => stripPrefix(s.machineId)).filter(Boolean) as string[]
    ),
    ...(globalPlacedIds ?? []),
  ]);

  // ── Zoom / pan ──────────────────────────────────────────────────────────────
  // Refs, because zooming needs the newest scale and pan together
  const viewRef = useRef({ scale, pan });
  viewRef.current = { scale, pan };

  /** Zooms while the point (x, y) of the board stays where it is. Without a point: the middle. */
  const zoomAt = useCallback((factor: number, x?: number, y?: number) => {
    const board = boardRef.current;
    if (!board) return;
    const { scale: from, pan: at } = viewRef.current;
    const to = Math.min(3, Math.max(MIN_SCALE, from * factor));
    const cx = x ?? board.clientWidth / 2, cy = y ?? board.clientHeight / 2;
    const next = { scale: to, pan: { x: cx - (cx - at.x) * (to / from), y: cy - (cy - at.y) * (to / from) } };
    viewRef.current = next;
    setScale(next.scale);
    setPan(next.pan);
  }, []);

  // React's own wheel handler cannot stop the page from scrolling
  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const box = board.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.0012), e.clientX - box.left, e.clientY - box.top);
    };
    board.addEventListener('wheel', onWheel, { passive: false });
    return () => board.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  const justPanned = useRef(false);
  function onMouseDown(e: React.MouseEvent) {
    const forced = e.button === 1 || e.altKey;
    // Drag empty space to move around; buttons, and tables while managing, keep their own drag
    if (!forced && (e.button !== 0 || (e.target as Element).closest('button, input, [data-no-pan]'))) return;
    if (forced) e.preventDefault();
    const { pan: from } = viewRef.current;
    const sx = e.clientX, sy = e.clientY;
    justPanned.current = false;
    const onMove = (ev: MouseEvent) => {
      if (!justPanned.current && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
      justPanned.current = true;
      setIsPanning(true);
      setPan({ x: from.x + ev.clientX - sx, y: from.y + ev.clientY - sy });
    };
    const onUp = () => {
      setIsPanning(false);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }

  useEffect(() => {
    const board = boardRef.current;
    if (!board || !findMachineId) return;
    for (const room of roomsRef.current) {
      const slot = room.slots.find((s) => s.machineId?.endsWith(findMachineId));
      if (!slot) continue;
      const desk = room.desk ?? DESK;
      setScale(1);
      setPan({ x: board.clientWidth / 2 - room.x - slot.x - desk.width / 2, y: board.clientHeight / 2 - room.y - T_HEAD - slot.y - desk.height / 2 });
      return;
    }
  }, [findMachineId]);

  function fitToScreen() {
    const board = boardRef.current;
    if (!board) return;
    // 40px at the bottom stays free for the zoom bar
    const fit = fitView([...rooms, ...decorations], board.clientWidth, board.clientHeight - 40);
    setScale(fit.scale);
    setPan(fit.pan);
  }

  // ── Table drag ──────────────────────────────────────────────────────────────
  function startTableDrag(e: React.MouseEvent, room: CanvasRoom) {
    if (!manageMode) return;
    e.stopPropagation();
    const mx = e.clientX, my = e.clientY, rx = room.x, ry = room.y;
    const onMove = (ev: MouseEvent) => {
      setRooms((prev) => prev.map((r) => r.id === room.id
        ? { ...r, x: snap(rx + (ev.clientX - mx) / scale), y: snap(ry + (ev.clientY - my) / scale) }
        : r));
    };
    const onUp = () => {
      saveRooms(roomsRef.current);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }

  // ── Table CRUD ──────────────────────────────────────────────────────────────
  function addTable(cfg: AddTableConfig) {
    const { width, height } = calcTableDims(cfg.slotCount, cfg.orientation);
    const positions = calcSlotPositions(cfg.slotCount, cfg.orientation);
    const slots: CanvasSlot[] = positions.map((p) => ({ id: uuid(), x: p.x, y: p.y, machineId: null }));
    const r: CanvasRoom = {
      id: uuid(), name: cfg.name,
      ...viewCenter(width, height),
      width, height, color: cfg.color,
      slots, orientation: cfg.orientation, chairs: defaultChairs(cfg.orientation),
    };
    const next = [...rooms, r];
    setRooms(next);
    saveRooms(next);
    setShowAddDialog(false);
  }

  function nextTableName() {
    const names = new Set(rooms.map((r) => r.name));
    let n = 1;
    while (names.has(`Table ${n}`)) n++;
    return `Table ${n}`;
  }

  function deleteTable(id: string) {
    const next = rooms.filter((r) => r.id !== id);
    setRooms(next);
    saveRooms(next);
  }

  function renameTable(id: string, name: string) {
    const next = rooms.map((r) => r.id === id ? { ...r, name } : r);
    setRooms(next);
    saveRooms(next);
  }

  function addSlot(roomId: string) {
    const room = rooms.find((r) => r.id === roomId)!;
    const orientation = room.orientation ?? 'horizontal';
    const newCount = room.slots.length + 1;
    const positions = calcSlotPositions(newCount, orientation, room.desk);
    const { width, height } = calcTableDims(newCount, orientation, room.desk);
    const newSlot: CanvasSlot = { id: uuid(), ...positions[newCount - 1], machineId: null };
    const updatedSlots = room.slots.map((s, i) => ({ ...s, ...positions[i] }));
    updatedSlots.push(newSlot);
    const next = rooms.map((r) => r.id === roomId ? { ...r, slots: updatedSlots, width, height } : r);
    setRooms(next);
    saveRooms(next);
  }

  function updateTable(id: string, patch: Partial<CanvasRoom>) {
    const next = rooms.map((r) => r.id === id ? { ...r, ...patch } : r);
    setRooms(next);
    saveRooms(next);
  }

  function deleteSlot(roomId: string, slotId: string) {
    const room = rooms.find((r) => r.id === roomId)!;
    const slot = room.slots.find((s) => s.id === slotId)!;
    if (slot.machineId) {
      setSlotError({ roomId, slotId });
      setTimeout(() => setSlotError(null), 2500);
      return;
    }
    const orientation = room.orientation ?? 'horizontal';
    const remaining   = room.slots.filter((s) => s.id !== slotId);
    const reflowed    = reflowSlots(remaining, orientation, room.desk);
    const { width, height } = calcTableDims(reflowed.length, orientation, room.desk);
    const next = rooms.map((r) => r.id === roomId ? { ...r, slots: reflowed, width, height } : r);
    setRooms(next);
    saveRooms(next);
  }

  function toggleOrientation(roomId: string) {
    const room = rooms.find((r) => r.id === roomId)!;
    const next_orientation: 'horizontal' | 'vertical' =
      (room.orientation ?? 'horizontal') === 'horizontal' ? 'vertical' : 'horizontal';
    const desk = room.desk && { width: room.desk.height, height: room.desk.width };
    const reflowed = reflowSlots(room.slots, next_orientation, desk);
    const { width, height } = calcTableDims(reflowed.length, next_orientation, desk);
    const next = rooms.map((r) => r.id === roomId
      ? { ...r, orientation: next_orientation, slots: reflowed, width, height, desk, chairs: r.chairs && defaultChairs(next_orientation) }
      : r
    );
    setRooms(next);
    saveRooms(next);
  }

  // ── Decorations ────────────────────────���───────────────────────────��────────
  /** Middle of what is on screen, so new items show up where the user is looking. */
  function viewCenter(width: number, height: number) {
    const board = boardRef.current;
    return {
      x: snap(((board?.clientWidth  ?? 0) / 2 - pan.x) / scale - width  / 2),
      y: snap(((board?.clientHeight ?? 0) / 2 - pan.y) / scale - height / 2),
    };
  }

  function addDecoration(type: FixtureType) {
    setBuildingLocked(false);
    const { width, height, color, label } = FIXTURES[type];
    const next = [...decorations, { id: uuid(), type, ...viewCenter(width, height), width, height, color, label }];
    setDecorations(next);
    saveDecos(next);
  }

  function renameDecoration(id: string, label: string) {
    const next = decorations.map((d) => d.id === id ? { ...d, label } : d);
    setDecorations(next);
    saveDecos(next);
  }

  function deleteDecoration(id: string) {
    const next = decorations.filter((d) => d.id !== id);
    setDecorations(next);
    saveDecos(next);
  }

  function startDecorationDrag(e: React.MouseEvent, dec: CanvasDecoration) {
    if (!manageMode) return;
    e.stopPropagation();
    const mx = e.clientX, my = e.clientY, dx = dec.x, dy = dec.y;
    const onMove = (ev: MouseEvent) => {
      setDecorations((prev) => prev.map((d) => d.id === dec.id
        ? { ...d, x: snap(dx + (ev.clientX - mx) / scale), y: snap(dy + (ev.clientY - my) / scale) }
        : d));
    };
    const onUp = () => {
      // A plain click must not save: a double-click to rename would save three times and conflict
      const now = decorationsRef.current.find((d) => d.id === dec.id);
      if (now && (now.x !== dx || now.y !== dy)) saveDecos(decorationsRef.current);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }

  function startDecorationResize(e: React.MouseEvent, dec: CanvasDecoration, handle: string) {
    e.stopPropagation();
    e.preventDefault();
    const startX = e.clientX, startY = e.clientY;
    const s = { ...dec };
    const θ = (dec.rotation ?? 0) * Math.PI / 180;
    const cosθ = Math.cos(θ), sinθ = Math.sin(θ);
    // Center in canvas space (x,y = top-left)
    const startCx = s.x + s.width / 2, startCy = s.y + s.height / 2;

    const onMove = (ev: MouseEvent) => {
      const cdx = (ev.clientX - startX) / scale;
      const cdy = (ev.clientY - startY) / scale;
      // Mouse delta in element local space
      const ldx =  cdx * cosθ + cdy * sinθ;
      const ldy = -cdx * sinθ + cdy * cosθ;

      let nw = s.width, nh = s.height, dcx = 0, dcy = 0;

      if (handle.includes('e')) {
        nw = snapUp(Math.max(GRID, s.width + ldx));
        const d = nw - s.width; dcx += d / 2 * cosθ; dcy += d / 2 * sinθ;
      }
      if (handle.includes('w')) {
        nw = snapUp(Math.max(GRID, s.width - ldx));
        const d = s.width - nw; dcx += d / 2 * cosθ; dcy += d / 2 * sinθ;
      }
      if (handle.includes('s')) {
        nh = snapUp(Math.max(GRID, s.height + ldy));
        const d = nh - s.height; dcx -= d / 2 * sinθ; dcy += d / 2 * cosθ;
      }
      if (handle.includes('n')) {
        nh = snapUp(Math.max(GRID, s.height - ldy));
        const d = nh - s.height; dcx += d / 2 * sinθ; dcy -= d / 2 * cosθ;
      }

      const newCx = startCx + dcx, newCy = startCy + dcy;
      setDecorations(prev => prev.map(d => d.id === dec.id
        ? { ...d, x: newCx - nw / 2, y: newCy - nh / 2, width: nw, height: nh }
        : d));
    };
    const onUp = () => {
      saveDecos(decorationsRef.current);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }

  function startDecorationRotate(e: React.MouseEvent, dec: CanvasDecoration) {
    e.stopPropagation();
    e.preventDefault();
    const canvasRect = boardRef.current?.getBoundingClientRect();
    if (!canvasRect) return;
    // Center of element in screen coords
    const screenCx = canvasRect.left + pan.x + (dec.x + dec.width  / 2) * scale;
    const screenCy = canvasRect.top  + pan.y + (dec.y + dec.height / 2) * scale;

    const onMove = (ev: MouseEvent) => {
      const dx = ev.clientX - screenCx, dy = ev.clientY - screenCy;
      let angle = Math.atan2(dy, dx) * (180 / Math.PI) + 90; // +90 so handle-at-top = 0°
      const step = ev.shiftKey ? 45 : 15;
      angle = Math.round(angle / step) * step;
      setDecorations(prev => prev.map(d => d.id === dec.id ? { ...d, rotation: angle } : d));
    };
    const onUp = () => {
      saveDecos(decorationsRef.current);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }

  // ── Assignment ──────────────────────────────────────────────────────────────
  async function handleAssignConfirm(reason: string) {
    if (!pendingAssign) return;
    const payloadObj: Record<string, string> = {
      layoutId, slotId: pendingAssign.slotId, machineId: pendingAssign.machineId, reason,
    };
    if (pendingAssign.sourceSlotId) {
      payloadObj.sourceSlotId = pendingAssign.sourceSlotId;
      if (pendingAssign.sourceRoomId) payloadObj.sourceRoomId = pendingAssign.sourceRoomId;
    }
    if (pendingAssign.displacedMachineId) {
      payloadObj.displacedMachineId = pendingAssign.displacedMachineId;
    }
    await request(
      `/api/machines/${pendingAssign.machineId}/tasks`,
      { method: 'POST', body: JSON.stringify({ action: 'assign', payload: JSON.stringify(payloadObj) }) },
      token,
    );
    // Optimistic UI only —2 do NOT persist to backend here.
    // The canvas JSON is only updated when the task completes (PersistAssignmentAsync).
    const next = rooms.map((r) => ({
      ...r,
      slots: r.slots.map((s) => {
        if (r.id === pendingAssign.roomId && s.id === pendingAssign.slotId)
          return { ...s, machineId: `pending:${pendingAssign.machineId}` };
        // Keep machine visible in source slot as "moving out" — don't clear it yet
        if (pendingAssign.sourceSlotId && r.id === pendingAssign.sourceRoomId && s.id === pendingAssign.sourceSlotId)
          return { ...s, machineId: `pending-out:${pendingAssign.machineId}` };
        return s;
      }),
    }));
    setRooms(next);
    setPendingAssign(null);
    qc.invalidateQueries({ queryKey: ['tasks'] });
    onAssigned?.(pendingAssign.hostname, pendingAssign.roomName, 'assign');
  }

  // ── Unassignment ─────────────────────────────────────────────────────────────
  async function handleUnassignConfirm(reason: string) {
    if (!pendingUnassign) return;
    const { machineId, roomId, slotId, hostname, roomName } = pendingUnassign;
    await request(
      `/api/machines/${machineId}/tasks`,
      { method: 'POST', body: JSON.stringify({ action: 'unassign', payload: JSON.stringify({ layoutId, slotId, machineId, reason }) }) },
      token,
    );
    // Optimistic: mark slot as pending-out so the machine stays visible but locked
    const next = rooms.map((r) => ({
      ...r,
      slots: r.slots.map((s) =>
        r.id === roomId && s.id === slotId ? { ...s, machineId: `pending-out:${machineId}` } : s
      ),
    }));
    setRooms(next);
    setPendingUnassign(null);
    qc.invalidateQueries({ queryKey: ['tasks'] });
    onAssigned?.(hostname, roomName, 'unassign');
  }

  // ── Drag end ────────────────────────────────────────────────────────────────
  function onDragEnd({ active, over }: DragEndEvent) {
    setActiveMachine(null);
    if (!over) return;
    const overId    = over.id as string;
    const machineId = active.id as string;
    const machine   = machineMap[machineId];
    if (!machine) return;

    // Drag to pool → open unassign confirmation dialog (creates a task, not immediate)
    if (overId === 'machine-pool') {
      let srcRoomId: string | undefined, srcSlotId: string | undefined;
      let srcSlot: CanvasSlot | undefined;
      let srcRoomName = '';
      for (const r of rooms) {
        for (const s of r.slots) {
          if (stripPrefix(s.machineId) === machineId) {
            srcRoomId = r.id; srcSlotId = s.id; srcSlot = s; srcRoomName = r.name;
          }
        }
      }
      if (!srcRoomId || !srcSlotId || !srcSlot) return;
      if (srcSlot.machineId?.startsWith('pending:') || srcSlot.machineId?.startsWith('pending-out:')) return;
      setPendingUnassign({ machineId, hostname: machine.hostname, roomId: srcRoomId, slotId: srcSlotId, roomName: srcRoomName });
      return;
    }

    if (!overId.startsWith('slot:')) return;
    const [, roomId, slotId] = overId.split(':');
    const room = rooms.find((r) => r.id === roomId);
    const slot = room?.slots.find((s) => s.id === slotId);
    if (!slot) return;

    // Block drops onto any slot with a pending task (destination or source-pending-out)
    if (slot.machineId?.startsWith('pending:') || slot.machineId?.startsWith('pending-out:')) return;

    const src = active.data.current as { type?: string; sourceRoomId?: string; sourceSlotId?: string } | undefined;

    // Also block if the machine being dragged is itself pending-out
    if (src?.sourceSlotId) {
      const srcRoom = rooms.find((r) => r.id === src.sourceRoomId);
      const srcSlotCheck = srcRoom?.slots.find((s) => s.id === src.sourceSlotId);
      if (srcSlotCheck?.machineId?.startsWith('pending-out:')) return;
    }

    const sourceRoom = src?.sourceRoomId ? rooms.find((r) => r.id === src.sourceRoomId) : undefined;

    // Occupied slot (not pending) → swap dialog
    if (slot.machineId) {
      const displacedMachine = machineMap[slot.machineId];
      setPendingAssign({
        machineId, hostname: machine.hostname,
        roomId, roomName: room!.name, slotId,
        sourceRoomId: src?.sourceRoomId, sourceSlotId: src?.sourceSlotId, sourceRoomName: sourceRoom?.name,
        displacedMachineId: slot.machineId, displacedHostname: displacedMachine?.hostname,
      });
      return;
    }

    setPendingAssign({
      machineId, hostname: machine.hostname,
      roomId, roomName: room!.name, slotId,
      sourceRoomId: src?.sourceRoomId, sourceSlotId: src?.sourceSlotId, sourceRoomName: sourceRoom?.name,
    });
  }

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <DndContext
      onDragStart={(e) => setActiveMachine(machineMap[e.active.id as string] ?? null)}
      onDragEnd={onDragEnd}
    >
      <div className="flex flex-1 overflow-hidden">
        {/* Canvas */}
        <div
          ref={boardRef}
          className="relative flex-1 overflow-hidden select-none"
          style={{
            backgroundColor: '#070d1a',
            backgroundImage: manageMode
              ? [
                  'linear-gradient(to right, rgba(148,163,184,0.1) 1px, transparent 1px)',
                  'linear-gradient(to bottom, rgba(148,163,184,0.1) 1px, transparent 1px)',
                ].join(', ')
              : 'none',
            backgroundSize: `${GRID * scale}px ${GRID * scale}px`,
            backgroundPosition: `${pan.x % (GRID * scale)}px ${pan.y % (GRID * scale)}px`,
            cursor: isPanning ? 'grabbing' : 'grab',
          }}
          onMouseDown={onMouseDown}
          // The click that ends a drag must not open the PC under the mouse
          onClickCapture={(e) => { if (justPanned.current) { justPanned.current = false; e.stopPropagation(); } }}
        >
          <div style={{ transform: `translate(${pan.x}px,${pan.y}px) scale(${scale})`, transformOrigin: '0 0', position: 'absolute', top: 0, left: 0 }}>
            {/* Decorations render below tables */}
            {decorations.map((dec) => (
              <DecorationBox
                key={dec.id}
                dec={dec}
                manageMode={manageMode && !buildingLocked}
                onDrag={(e) => startDecorationDrag(e, dec)}
                onDelete={() => deleteDecoration(dec.id)}
                onRename={(label) => renameDecoration(dec.id, label)}
                onResizeStart={(e, handle) => startDecorationResize(e, dec, handle)}
                onRotateStart={(e) => startDecorationRotate(e, dec)}
              />
            ))}
            {rooms.map((room) => (
              <TableBox
                key={room.id}
                room={room}
                machineMap={machineMap}
                manageMode={manageMode}
                slotError={slotError}
                findMachineId={findMachineId}
                onDragHeader={(e) => startTableDrag(e, room)}
                onRename={(name) => renameTable(room.id, name)}
                onDelete={() => room.slots.some((s) => s.machineId)
                  ? placementToast.error('Finish open moves and unassign all PCs before deleting this table.')
                  : setDeleteTarget(room)}
                onAddSlot={() => addSlot(room.id)}
                onDeleteSlot={(sid) => deleteSlot(room.id, sid)}
                onToggleOrientation={() => toggleOrientation(room.id)}
                onUpdate={(patch) => updateTable(room.id, patch)}
              />
            ))}
          </div>

          {rooms.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="text-center text-slate-400">
                <Monitor size={40} className="mx-auto mb-3 opacity-30" />
                <p className="text-sm">{manageMode ? 'Click "+ Add table" to build your floor plan' : 'Enable Manage mode to add tables'}</p>
              </div>
            </div>
          )}

          {manageMode && (
            <div className="absolute top-3 left-3 flex items-center gap-1.5">
              <button
                onClick={() => setShowAddDialog(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-300 bg-slate-800/90 hover:bg-slate-700 border border-slate-600/60 rounded-lg backdrop-blur-sm transition-colors"
              >
                <Plus size={12} /> Add table
              </button>
              <DropdownMenu>
                <DropdownMenuTrigger className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-300 bg-slate-800/90 hover:bg-slate-700 border border-slate-600/60 rounded-lg transition-colors">
                  <Plus size={12} /> Add item <ChevronDown size={12} />
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-52">
                  {FIXTURE_GROUPS.map((g) => (
                    <DropdownMenuGroup key={g.name}>
                      <DropdownMenuLabel>{g.name}</DropdownMenuLabel>
                      {g.types.map((type) => (
                        <DropdownMenuItem key={type} onSelect={() => addDecoration(type)}>{FIXTURES[type].name}</DropdownMenuItem>
                      ))}
                    </DropdownMenuGroup>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              <button
                aria-pressed={!buildingLocked}
                onClick={() => setBuildingLocked((v) => !v)}
                title="Walls, doors and other items only move while unlocked"
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs border rounded-lg transition-colors ${buildingLocked ? 'text-slate-300 bg-slate-800/90 hover:bg-slate-700 border-slate-600/60' : 'text-white bg-blue-600 hover:bg-blue-500 border-blue-500'}`}
              >
                {buildingLocked ? <Lock size={12} /> : <LockOpen size={12} />} {buildingLocked ? 'Building locked' : 'Building unlocked'}
              </button>
            </div>
          )}

          <div className="absolute flex items-center overflow-hidden text-xs border rounded-lg bottom-4 left-4 bg-slate-800/90 border-slate-700/50 backdrop-blur-sm">
            <button aria-label="Zoom in" onClick={() => zoomAt(1.2)} className="px-3 py-2 transition-colors hover:bg-slate-700/50 text-slate-400">+</button>
            <span className="text-slate-300 px-2 min-w-[3rem] text-center tabular-nums">{Math.round(scale * 100)}%</span>
            <button aria-label="Zoom out" onClick={() => zoomAt(1 / 1.2)} className="px-3 py-2 transition-colors hover:bg-slate-700/50 text-slate-400">−</button>
            <button onClick={fitToScreen} className="px-3 py-2 transition-colors border-l hover:bg-slate-700/50 text-slate-300 border-slate-700/50">Fit to screen</button>
            <button onClick={() => { setScale(1); setPan({ x: 0, y: 0 }); }} className="px-3 py-2 transition-colors border-l hover:bg-slate-700/50 text-slate-400 border-slate-700/50">Reset</button>
          </div>
        </div>

        {/* Machine pool — inside DndContext so it can receive drops */}
        <MachinePool machines={machines} placedMachineIds={placedMachineIds} manageMode={manageMode} />
      </div>

      <DragOverlay dropAnimation={null}>
        {activeMachine && (
          <div className="flex items-center gap-2 px-3 py-2 text-xs border border-blue-500 rounded-lg shadow-2xl pointer-events-none bg-slate-800 text-slate-200 opacity-90">
            <Monitor size={13} className="text-blue-400" />
            {activeMachine.hostname}
          </div>
        )}
      </DragOverlay>

      {pendingAssign && (
        <AssignDialog
          hostname={pendingAssign.hostname}
          roomName={pendingAssign.roomName}
          sourceRoomName={pendingAssign.sourceRoomName}
          displacedHostname={pendingAssign.displacedHostname}
          onConfirm={handleAssignConfirm}
          onCancel={() => setPendingAssign(null)}
        />
      )}
      {pendingUnassign && (
        <UnassignDialog
          hostname={pendingUnassign.hostname}
          roomName={pendingUnassign.roomName}
          onConfirm={handleUnassignConfirm}
          onCancel={() => setPendingUnassign(null)}
        />
      )}
      <ConfirmDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} title={`Delete ${deleteTarget?.name}?`} action="Delete table" onConfirm={() => deleteTable(deleteTarget!.id)}>
        You can bring it back with Undo.
      </ConfirmDialog>
      {showAddDialog && (
        <AddTableDialog
          defaultName={nextTableName()}
          onAdd={addTable}
          onCancel={() => setShowAddDialog(false)}
        />
      )}
    </DndContext>
  );
}

// ── DecorationBox ─────────────────────────────────────────────────────────────

const RESIZE_HANDLES = [
  { id: 'n',  cursor: 'ns-resize',   style: { top: -5,    left: '50%', transform: 'translateX(-50%)' } },
  { id: 's',  cursor: 'ns-resize',   style: { bottom: -5, left: '50%', transform: 'translateX(-50%)' } },
  { id: 'e',  cursor: 'ew-resize',   style: { right: -5,  top: '50%',  transform: 'translateY(-50%)' } },
  { id: 'w',  cursor: 'ew-resize',   style: { left: -5,   top: '50%',  transform: 'translateY(-50%)' } },
  { id: 'ne', cursor: 'nesw-resize', style: { top: -5,    right: -5 } },
  { id: 'nw', cursor: 'nwse-resize', style: { top: -5,    left: -5  } },
  { id: 'se', cursor: 'nwse-resize', style: { bottom: -5, right: -5 } },
  { id: 'sw', cursor: 'nesw-resize', style: { bottom: -5, left: -5  } },
] as const;

function DecorationBox({ dec, manageMode, onDrag, onDelete, onRename, onResizeStart, onRotateStart }: {
  dec: CanvasDecoration; manageMode: boolean;
  onDrag: (e: React.MouseEvent) => void;
  onDelete: () => void;
  onRename: (label: string) => void;
  onResizeStart: (e: React.MouseEvent, handle: string) => void;
  onRotateStart: (e: React.MouseEvent) => void;
}) {
  const [editing, setEditing] = useState(false);
  const rotation = dec.rotation ?? 0;
  const fixtureName = FIXTURES[dec.type]?.name ?? 'Item';
  const canRename = manageMode && FIXTURES[dec.type]?.label !== undefined;
  // Room names scale with their box, so resizing the box resizes the text
  const fontSize = dec.type === 'label' ? dec.height * 0.6 : Math.min(24, dec.height * 0.5);

  return (
    <div
      style={{
        position: 'absolute',
        left: dec.x, top: dec.y,
        width: dec.width, height: dec.height,
        transform: `rotate(${rotation}deg)`,
        transformOrigin: 'center center',
      }}
      className="group"
      data-no-pan={manageMode || undefined}
      title={canRename ? 'Double-click to change the text' : undefined}
      onMouseDown={manageMode ? onDrag : undefined}
      onDoubleClick={canRename ? () => setEditing(true) : undefined}
    >
      <div className={`w-full h-full ${manageMode ? 'cursor-grab' : ''}`}>
        <FixtureShape dec={dec} />
      </div>
      {editing ? (
        <input
          autoFocus defaultValue={dec.label ?? ''} aria-label={`${fixtureName} text`}
          onMouseDown={(e) => e.stopPropagation()}
          onBlur={(e) => { setEditing(false); if (e.target.value.trim() !== (dec.label ?? '')) onRename(e.target.value.trim()); }}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setEditing(false); }}
          className="absolute inset-0 z-30 text-center border border-blue-400 rounded outline-none bg-slate-900 text-slate-100"
          style={{ fontSize }}
        />
      ) : dec.label && (
        <span className="absolute inset-0 flex items-center justify-center font-medium leading-none pointer-events-none whitespace-nowrap text-slate-300" style={{ fontSize }}>
          {dec.label}
        </span>
      )}

      {manageMode && (
        <>
          {/* Hover selection ring */}
          <div className="absolute inset-0 border rounded opacity-0 pointer-events-none border-blue-400/40 group-hover:opacity-100" />

          {/* Rotation handle — sits above the element in local space */}
          <div
            className="absolute z-20 flex flex-col items-center -translate-x-1/2 opacity-0 left-1/2 group-hover:opacity-100"
            style={{ top: -28, pointerEvents: 'auto' }}
            onMouseDown={(e) => { e.stopPropagation(); onRotateStart(e); }}
          >
            <div
              className="flex items-center justify-center w-5 h-5 transition-colors border rounded-full bg-blue-600/80 border-blue-300/60 hover:bg-blue-500"
              style={{ cursor: 'crosshair' }}
            >
              <RotateCw size={9} className="text-white" />
            </div>
            <div className="w-px h-3 bg-blue-400/40" />
          </div>

          {/* Resize handles */}
          {RESIZE_HANDLES.map((h) => (
            <div
              key={h.id}
              className="absolute w-2.5 h-2.5 bg-white border-2 border-blue-500 rounded-sm opacity-0 group-hover:opacity-100 z-20 hover:bg-blue-100 transition-colors"
              style={{ ...h.style, cursor: h.cursor, pointerEvents: 'auto' }}
              onMouseDown={(e) => { e.stopPropagation(); onResizeStart(e, h.id); }}
            />
          ))}

          {/* Delete button */}
          <button
            onMouseDown={(e) => e.stopPropagation()}
            onClick={onDelete}
            aria-label={`Delete ${fixtureName.toLowerCase()}`}
            className="absolute z-30 flex items-center justify-center w-6 h-6 transition-opacity bg-red-600 focus-visible:opacity-100 rounded-full opacity-0 -top-2 -right-2 group-hover:opacity-100 hover:bg-red-500"
          >
            <Trash2 size={12} className="text-white" />
          </button>

          {/* Rotation angle label */}
          {rotation % 360 !== 0 && (
            <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-xs text-blue-400 font-mono opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap">
              {((rotation % 360) + 360) % 360}°
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ── TableBox ──────────────────────────────────────────────────────────────────

function TableBox({
  room, machineMap, manageMode, slotError, findMachineId,
  onDragHeader, onRename, onDelete, onAddSlot, onDeleteSlot, onToggleOrientation, onUpdate,
}: {
  room: CanvasRoom; machineMap: Record<string, Machine>; manageMode: boolean;
  slotError: { roomId: string; slotId: string } | null;
  findMachineId?: string | null;
  onDragHeader: (e: React.MouseEvent) => void;
  onRename: (name: string) => void; onDelete: () => void;
  onAddSlot: () => void; onDeleteSlot: (id: string) => void;
  onToggleOrientation: () => void;
  onUpdate: (patch: Partial<CanvasRoom>) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [nameVal, setNameVal] = useState(room.name);
  const orientation = room.orientation ?? 'horizontal';
  const rotation = room.rotation ?? 0;

  function moveChairs() {
    const opposite: Record<ChairSide, ChairSide> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
    onUpdate({ chairs: room.chairs ? opposite[room.chairs] : defaultChairs(orientation) });
  }

  function commitRename() {
    setEditing(false);
    if (nameVal.trim()) onRename(nameVal.trim());
    else setNameVal(room.name);
  }

  return (
    <div
      style={{ position: 'absolute', left: room.x, top: room.y, width: room.width, height: room.height, transform: rotation ? `rotate(${rotation}deg)` : undefined }}
      className="overflow-visible rounded-xl"
      data-no-pan={manageMode || undefined}
    >
      {manageMode && <div className="absolute inset-0 border border-dashed rounded-xl border-slate-500/50" />}

      {/* Header */}
      <div
        onMouseDown={manageMode ? onDragHeader : undefined}
        className={`relative z-10 flex items-center gap-1 px-2.5 py-1.5 ${manageMode ? 'cursor-grab active:cursor-grabbing' : ''}`}
        style={{ height: T_HEAD }}
      >
        {manageMode && <GripVertical size={11} className="text-slate-500 shrink-0" />}
        {editing ? (
          <input
            autoFocus value={nameVal} aria-label="Table name"
            onChange={(e) => setNameVal(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') { setEditing(false); setNameVal(room.name); } }}
            className="flex-1 text-xs bg-transparent border-b border-blue-400 outline-none text-slate-100"
            onMouseDown={(e) => e.stopPropagation()}
          />
        ) : (
          <span
            className={`flex-1 text-xs font-semibold text-slate-200 truncate ${manageMode ? 'cursor-text' : ''}`}
            title={room.name}
            onDoubleClick={manageMode ? () => setEditing(true) : undefined}
          >
            {room.name}
          </span>
        )}
        {manageMode && (
          <div onMouseDown={(e) => e.stopPropagation()}>
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger aria-label={`Options for ${room.name}`} className="flex items-center justify-center w-6 h-6 rounded text-slate-300 hover:bg-slate-700">
                <Ellipsis size={16} />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem onSelect={onAddSlot}>Add a desk</DropdownMenuItem>
                <DropdownMenuItem onSelect={moveChairs}>{room.chairs ? 'Move chairs to other side' : 'Show chairs'}</DropdownMenuItem>
                <DropdownMenuItem onSelect={onToggleOrientation}>{orientation === 'horizontal' ? 'Make vertical' : 'Make horizontal'}</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => onUpdate({ rotation: (rotation + 15) % 360 })}>Turn right 15°</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => onUpdate({ rotation: (rotation - 15) % 360 })}>Turn left 15°</DropdownMenuItem>
                {rotation !== 0 && <DropdownMenuItem onSelect={() => onUpdate({ rotation: 0 })}>Set straight</DropdownMenuItem>}
                <DropdownMenuItem variant="destructive" onSelect={onDelete}>Delete table</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      {/* Slots */}
      <div style={{ position: 'absolute', top: T_HEAD, left: 0, right: 0, bottom: 0 }}>
        {room.slots.map((slot) => {
          const rawId = slot.machineId;
          const realId = rawId?.replace(/^pending(-out)?:/, '') ?? null;
          return (
            <SlotBox
              key={slot.id}
              slot={slot}
              roomId={room.id}
              color={room.color}
              chairs={room.chairs}
              desk={room.desk ?? DESK}
              machine={realId ? machineMap[realId] : undefined}
              found={!!findMachineId && realId === findMachineId}
              isPending={rawId?.startsWith('pending:') && !rawId.startsWith('pending-out:') ? true : false}
              isPendingOut={rawId?.startsWith('pending-out:') ?? false}
              manageMode={manageMode}
              hasError={slotError?.roomId === room.id && slotError?.slotId === slot.id}
              onDelete={() => onDeleteSlot(slot.id)}
            />
          );
        })}
      </div>
    </div>
  );
}

// ── SlotBox ───────────────────────────────────────────────────────────────────

function SlotBox({ found, slot, roomId, color, chairs, desk, machine, isPending, isPendingOut, manageMode, hasError, onDelete }: {
  found: boolean; slot: CanvasSlot; roomId: string; color: string; chairs?: ChairSide; desk: typeof DESK; machine?: Machine; isPending: boolean; isPendingOut: boolean;
  manageMode: boolean; hasError: boolean; onDelete: () => void;
}) {
  const navigate    = useNavigate();
  useMachineSubscription(machine?.id);
  const liveMetrics = useMachineStore((s) => machine ? s.liveMetrics[machine.id] : undefined);
  const liveStatus  = useMachineStore((s) => machine ? s.liveStatus[machine.id] : undefined);
  const status      = (liveStatus ?? machine?.status) as MachineStatus | undefined;

  const isLocked = isPending || isPendingOut;

  const { isOver, setNodeRef } = useDroppable({
    id: `slot:${roomId}:${slot.id}`,
    disabled: !manageMode || isLocked,
  });

  const { setNodeRef: setDragRef, attributes: dragAttrs, listeners: dragListeners, isDragging } = useDraggable({
    id: machine?.id ?? `empty-${slot.id}`,
    disabled: !manageMode || !machine || isLocked,
    data: { type: 'slot', sourceRoomId: roomId, sourceSlotId: slot.id },
  });

  const statusDot = status === 'Online' ? 'bg-emerald-400 shadow-[0_0_4px_#34d399]' : status === 'Pending' ? 'bg-amber-400' : 'bg-slate-600';
  const isOnline  = status === 'Online';

  if (!machine) {
    return (
      <div
        ref={setNodeRef}
        style={{ position: 'absolute', left: slot.x, top: slot.y, ...desk }}
        className="flex items-center justify-center group"
      >
        <DeskShape side={chairs} desk={desk} color={color} state="empty" highlight={isOver} />
        <span className="relative text-xs text-slate-400">Empty</span>
        {hasError && (
          <span className="absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap text-xs text-red-400 bg-slate-900 border border-red-700/40 rounded px-1.5 py-0.5 z-20">
            Cannot delete occupied slot
          </span>
        )}
        {manageMode && (
          <button
            onClick={onDelete}
            aria-label="Delete empty slot"
            className="absolute z-10 flex items-center justify-center w-6 h-6 transition-opacity bg-red-600 focus-visible:opacity-100 rounded-full opacity-0 -top-2 -right-2 group-hover:opacity-100"
          >
            <Trash2 size={12} className="text-white" />
          </button>
        )}
      </div>
    );
  }

  const deskState: DeskState = isLocked || status === 'Pending' ? 'pending' : isOnline ? 'online' : 'offline';
  // Keeps the text off the screens, which stand opposite the chair
  const textInset = { top: 'pb-5', bottom: 'pt-5', left: 'pr-5', right: 'pl-5' }[chairs ?? 'bottom'];
  const label = isPending ? 'Assigning…' : isPendingOut ? 'Moving…' : status;
  const labelColor = isLocked || status === 'Pending' ? 'text-amber-400' : isOnline ? 'text-emerald-400' : 'text-slate-400';
  const openDetail = () => navigate(`/machines/${machine.id}`);

  return (
    // Closed in manage mode, where it would hang over drags and the assign dialog
    <HoverCard openDelay={400} closeDelay={100} open={manageMode ? false : undefined}>
      <HoverCardTrigger asChild>
        <div
          ref={setNodeRef}
          style={{ position: 'absolute', left: slot.x, top: slot.y, ...desk }}
          className={`group rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring ${found ? 'ring-4 ring-yellow-300 motion-safe:animate-pulse' : ''} ${manageMode ? '' : 'cursor-pointer'}`}
          {...(manageMode ? {} : {
            role: 'link',
            tabIndex: 0,
            'aria-label': `${machine.hostname}, ${label}`,
            onClick: openDetail,
            onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter') openDetail(); },
          })}
        >
          {/* Monitor bezel — drag handle in manage mode */}
          <div
            ref={setDragRef}
            className={`relative w-full h-full ${textInset} ${manageMode && !isLocked ? 'cursor-grab active:cursor-grabbing' : ''}`}
            style={{ opacity: isDragging ? 0.35 : 1 }}
            {...(manageMode && machine && !isPending ? { ...dragAttrs, ...dragListeners } : {})}
          >
            <DeskShape side={chairs} desk={desk} color={color} state={deskState} highlight={isOver} />
            <div className="relative flex flex-col justify-center h-full gap-1 px-1.5">
              <span className={`flex items-center gap-1.5 text-xs leading-none ${labelColor}`}>
                <span className={`w-2 h-2 rounded-full shrink-0 ${statusDot} ${isOnline ? 'animate-pulse' : ''}`} />
                {label}
              </span>
              <span className="text-[13px] font-semibold leading-tight text-slate-100 wrap-anywhere line-clamp-2" title={machine.hostname}>
                {machine.hostname}
              </span>
            </div>
          </div>

          {/* Occupied-slot delete is blocked — show tooltip instead */}
          {manageMode && hasError && (
            <span className="absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap text-xs text-red-400 bg-slate-900 border border-red-700/40 rounded px-1.5 py-0.5 z-20">
              Cannot delete occupied slot
            </span>
          )}
        </div>
      </HoverCardTrigger>

      <HoverCardContent side="right">
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-slate-100">{machine.hostname}</p>
              <p className="text-xs text-slate-400 mt-0.5">{machine.ipAddress ?? machine.macAddress}</p>
            </div>
            <span className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded-full shrink-0 ${
              status === 'Online' ? 'bg-emerald-900/40 text-emerald-400' :
              status === 'Pending' ? 'bg-amber-900/40 text-amber-400' :
              'bg-slate-700/40 text-slate-400'}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${statusDot}`} />
              {status}
            </span>
          </div>
          <div className="grid gap-1">
            <MetricRow icon={Cpu}         label="CPU"      value={liveMetrics?.cpuPct   != null ? `${liveMetrics.cpuPct}%`    : '—'} />
            <MetricRow icon={MemoryStick} label="RAM"      value={liveMetrics?.ramPct   != null ? `${liveMetrics.ramPct}%`    : '—'} />
            <MetricRow icon={HardDrive}   label="Disk size" value={liveMetrics?.diskGb   != null ? `${liveMetrics.diskGb} GB`  : '—'} />
            <MetricRow icon={ArrowUp}     label="Upload"   value={liveMetrics?.netUp    != null ? `${liveMetrics.netUp} KB/s` : '—'} />
            <MetricRow icon={ArrowDown}   label="Download" value={liveMetrics?.netDown  != null ? `${liveMetrics.netDown} KB/s` : '—'} />
            <MetricRow icon={User}        label="Employee" value={machine.assignedEmployeeName ?? 'Unassigned'} />
          </div>
          {(machine.os || machine.cpu) && (
            <div className="pt-2 border-t border-slate-700/50 space-y-0.5">
              {machine.os  && <p className="text-xs text-slate-400">{machine.os}</p>}
              {machine.cpu && <p className="text-xs text-slate-400">{machine.cpu}</p>}
            </div>
          )}
          <button
            onClick={openDetail}
            className="w-full mt-1 px-3 py-1.5 text-xs text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
          >
            Manage Machine
          </button>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}

function MetricRow({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="flex items-center gap-1.5 bg-slate-800/60 rounded-lg px-2 py-1">
      <Icon size={10} className="text-slate-500 shrink-0" />
      <span className="text-xs text-slate-400 flex-1">{label}</span>
      <span className="text-xs text-slate-300 font-mono">{value}</span>
    </div>
  );
}
