import { useCallback, useEffect, useRef, useState } from 'react';
import { request } from '@/lib/api-client';
import { DndContext, DragOverlay, useDraggable, useDroppable, type DragEndEvent } from '@dnd-kit/core';
import { useQueryClient } from '@tanstack/react-query';
import {
  Monitor, Plus, Trash2, GripVertical, Cpu, MemoryStick, HardDrive,
  ArrowUp, ArrowDown, User, ArrowLeftRight, ArrowUpDown, RotateCw,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { CanvasData, CanvasDecoration, CanvasRoom, CanvasSlot, Machine, MachineStatus } from '@enterprise-it/shared';
import { useMachineStore } from '@/store/machineStore';
import { useMachineSubscription } from '@/features/machines/useMachineSubscription';
import { useAuthStore } from '@/store/authStore';
import { AssignDialog } from './AssignDialog';
import { UnassignDialog } from './UnassignDialog';
import { AddTableDialog, type AddTableConfig } from './AddTableDialog';
import { MachinePool } from './MachinePool';
import { CanvasToolbar } from './CanvasToolbar';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { Badge } from '@/components/ui/badge';
import { v4 as uuid } from 'uuid';
import {
  SLOT_W, SLOT_H, GRID,
  snap, snapUp,
  calcTableDims, calcSlotPositions, reflowSlots,
  T_HEAD,
} from './canvas-utils';

// ── Types ─────────────────────────────────────────────────────────────────────
interface Props {
  layoutId: string;
  data: CanvasData;
  machines: Machine[];
  manageMode: boolean;
  onSave: (newData: CanvasData) => void;
  onAssigned?: (hostname: string, roomName: string, action?: 'assign' | 'unassign') => void;
  globalPlacedIds?: Set<string>;
}

interface PendingAssign {
  machineId: string; hostname: string;
  roomId: string; roomName: string; slotId: string;
  sourceRoomId?: string; sourceSlotId?: string; sourceRoomName?: string;
  displacedMachineId?: string; displacedHostname?: string;
}

// ── CanvasBoard ───────────────────────────────────────────────────────────────
export function CanvasBoard({ layoutId, data, machines, manageMode, onSave, onAssigned, globalPlacedIds }: Props) {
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
  const panStart = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);

  const [pendingAssign, setPendingAssign]   = useState<PendingAssign | null>(null);
  const [pendingUnassign, setPendingUnassign] = useState<{
    machineId: string; hostname: string; roomId: string; slotId: string; roomName: string;
  } | null>(null);
  const [activeMachine, setActiveMachine] = useState<Machine | null>(null);
  const [slotError, setSlotError]         = useState<{ roomId: string; slotId: string } | null>(null);
  const [showAddDialog, setShowAddDialog] = useState(false);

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

  // ── Fit to screen ───────────────────────────────────────────────────────────
  function fitToScreen() {
    if (!boardRef.current) return;
    const all = [
      ...rooms.map((r) => ({ x: r.x, y: r.y, w: r.width, h: r.height })),
      ...decorations.map((d) => ({ x: d.x, y: d.y, w: d.width, h: d.height })),
    ];
    if (all.length === 0) { setScale(1); setPan({ x: 0, y: 0 }); return; }
    const minX = Math.min(...all.map((a) => a.x));
    const minY = Math.min(...all.map((a) => a.y));
    const maxX = Math.max(...all.map((a) => a.x + a.w));
    const maxY = Math.max(...all.map((a) => a.y + a.h));
    const pad  = 60;
    const rect = boardRef.current.getBoundingClientRect();
    const s    = Math.min(2.5, Math.max(0.15,
      Math.min((rect.width - pad * 2) / (maxX - minX), (rect.height - pad * 2) / (maxY - minY)),
    ));
    setScale(s);
    setPan({
      x: (rect.width  - (maxX - minX) * s) / 2 - minX * s,
      y: (rect.height - (maxY - minY) * s) / 2 - minY * s,
    });
  }

  // ── Keyboard shortcuts ───────────────────────────────────────────────────────
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === '=' || e.key === '+') setScale((s) => Math.min(3, s + 0.1));
      if (e.key === '-')                  setScale((s) => Math.max(0.25, s - 0.1));
      if (e.key === '0')                  { setScale(1); setPan({ x: 0, y: 0 }); }
      if (e.key.toLowerCase() === 'f')    fitToScreen();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rooms, decorations]);

  // ── Zoom / pan ──────────────────────────────────────────────────────────────
  const onWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    setScale((s) => Math.min(3, Math.max(0.25, s - e.deltaY * 0.001)));
  }, []);

  function onMouseDown(e: React.MouseEvent) {
    if (e.button === 1 || e.altKey) {
      e.preventDefault();
      setIsPanning(true);
      panStart.current = { x: e.clientX, y: e.clientY, ox: pan.x, oy: pan.y };
    }
  }
  function onMouseMove(e: React.MouseEvent) {
    if (!isPanning || !panStart.current) return;
    setPan({ x: panStart.current.ox + e.clientX - panStart.current.x, y: panStart.current.oy + e.clientY - panStart.current.y });
  }
  function onMouseUp() { setIsPanning(false); panStart.current = null; }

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
      x: snap(60 + Math.random() * 60), y: snap(60 + Math.random() * 60),
      width, height, color: cfg.color,
      slots, orientation: cfg.orientation,
    };
    const next = [...rooms, r];
    setRooms(next);
    saveRooms(next);
    setShowAddDialog(false);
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
    const positions = calcSlotPositions(newCount, orientation);
    const { width, height } = calcTableDims(newCount, orientation);
    const newSlot: CanvasSlot = { id: uuid(), ...positions[newCount - 1], machineId: null };
    const updatedSlots = room.slots.map((s, i) => ({ ...s, ...positions[i] }));
    updatedSlots.push(newSlot);
    const next = rooms.map((r) => r.id === roomId ? { ...r, slots: updatedSlots, width, height } : r);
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
    const reflowed    = reflowSlots(remaining, orientation);
    const { width, height } = calcTableDims(reflowed.length, orientation);
    const next = rooms.map((r) => r.id === roomId ? { ...r, slots: reflowed, width, height } : r);
    setRooms(next);
    saveRooms(next);
  }

  function toggleOrientation(roomId: string) {
    const room = rooms.find((r) => r.id === roomId)!;
    const next_orientation: 'horizontal' | 'vertical' =
      (room.orientation ?? 'horizontal') === 'horizontal' ? 'vertical' : 'horizontal';
    const reflowed = reflowSlots(room.slots, next_orientation);
    const { width, height } = calcTableDims(reflowed.length, next_orientation);
    const next = rooms.map((r) => r.id === roomId
      ? { ...r, orientation: next_orientation, slots: reflowed, width, height }
      : r
    );
    setRooms(next);
    saveRooms(next);
  }

  // ── Decorations ────────────────────────���───────────────────────────��────────
  function addWall() {
    const dec: CanvasDecoration = {
      id: uuid(), type: 'wall',
      x: snap(80 + Math.random() * 60), y: snap(80 + Math.random() * 60),
      width: snapUp(200), height: GRID,
      color: '#475569',
    };
    const next = [...decorations, dec];
    setDecorations(next);
    saveDecos(next);
  }

  function addPillar() {
    const dec: CanvasDecoration = {
      id: uuid(), type: 'pillar',
      x: snap(80 + Math.random() * 60), y: snap(80 + Math.random() * 60),
      width: GRID * 2, height: GRID * 2,
      color: '#334155',
    };
    const next = [...decorations, dec];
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
      saveDecos(decorationsRef.current);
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

    // Dropping a machine back onto its own slot — no-op
    if (src?.sourceRoomId === roomId && src?.sourceSlotId === slotId) return;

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
      <div className="flex flex-col flex-1 overflow-hidden">
        {/* Persistent toolbar */}
        <CanvasToolbar
          manageMode={manageMode}
          scale={scale}
          onZoomIn={() => setScale((s) => Math.min(3, s + 0.1))}
          onZoomOut={() => setScale((s) => Math.max(0.25, s - 0.1))}
          onReset={() => { setScale(1); setPan({ x: 0, y: 0 }); }}
          onFit={fitToScreen}
          onAddTable={() => setShowAddDialog(true)}
          onAddWall={addWall}
          onAddPillar={addPillar}
        />

        {/* Canvas + pool */}
        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* Canvas viewport */}
          <div
            ref={boardRef}
            className="relative flex-1 overflow-hidden select-none"
            style={{
              backgroundColor: '#070d1a',
              backgroundImage: manageMode
                ? [
                    'linear-gradient(to right, rgba(148,163,184,0.07) 1px, transparent 1px)',
                    'linear-gradient(to bottom, rgba(148,163,184,0.07) 1px, transparent 1px)',
                  ].join(', ')
                : 'none',
              backgroundSize: `${GRID * scale}px ${GRID * scale}px`,
              backgroundPosition: `${pan.x % (GRID * scale)}px ${pan.y % (GRID * scale)}px`,
              cursor: isPanning ? 'grabbing' : 'default',
            }}
            onWheel={onWheel}
            onMouseDown={onMouseDown}
            onMouseMove={onMouseMove}
            onMouseUp={onMouseUp}
          >
            <div style={{ transform: `translate(${pan.x}px,${pan.y}px) scale(${scale})`, transformOrigin: '0 0', position: 'absolute', top: 0, left: 0 }}>
              {decorations.map((dec) => (
                <DecorationBox
                  key={dec.id}
                  dec={dec}
                  manageMode={manageMode}
                  onDrag={(e) => startDecorationDrag(e, dec)}
                  onDelete={() => deleteDecoration(dec.id)}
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
                  onDragHeader={(e) => startTableDrag(e, room)}
                  onRename={(name) => renameTable(room.id, name)}
                  onDelete={() => deleteTable(room.id)}
                  onAddSlot={() => addSlot(room.id)}
                  onDeleteSlot={(sid) => deleteSlot(room.id, sid)}
                  onToggleOrientation={() => toggleOrientation(room.id)}
                />
              ))}
            </div>

            {rooms.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="text-center">
                  <Monitor size={36} className="mx-auto mb-3 text-slate-700" />
                  <p className="text-sm text-slate-700">
                    {manageMode ? 'Click "+ Table" in the toolbar to start building' : 'Switch to Manage mode to add tables'}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Machine pool */}
          <MachinePool machines={machines} placedMachineIds={placedMachineIds} manageMode={manageMode} />
        </div>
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
      {showAddDialog && (
        <AddTableDialog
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

function DecorationBox({ dec, manageMode, onDrag, onDelete, onResizeStart, onRotateStart }: {
  dec: CanvasDecoration; manageMode: boolean;
  onDrag: (e: React.MouseEvent) => void;
  onDelete: () => void;
  onResizeStart: (e: React.MouseEvent, handle: string) => void;
  onRotateStart: (e: React.MouseEvent) => void;
}) {
  const isPillar = dec.type === 'pillar';
  const rotation = dec.rotation ?? 0;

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
      onMouseDown={manageMode ? onDrag : undefined}
    >
      {/* Visual fill */}
      {isPillar ? (
        <div
          className="flex items-center justify-center w-full h-full rounded"
          style={{ backgroundColor: dec.color ?? '#334155', border: '1px solid rgba(148,163,184,0.2)', cursor: manageMode ? 'grab' : 'default' }}
        >
          <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: 'rgba(0,0,0,0.25)', border: '1px solid rgba(148,163,184,0.15)' }} />
        </div>
      ) : (
        <div
          className="w-full h-full rounded-sm"
          style={{
            backgroundColor: dec.color ?? '#475569',
            backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 3px, rgba(0,0,0,0.18) 3px, rgba(0,0,0,0.18) 4px)',
            border: '1px solid rgba(148,163,184,0.15)',
            cursor: manageMode ? 'grab' : 'default',
          }}
        />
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
            className="absolute z-30 flex items-center justify-center w-4 h-4 transition-opacity bg-red-600 rounded-full opacity-0 -top-2 -right-2 group-hover:opacity-100 hover:bg-red-500"
          >
            <Trash2 size={7} className="text-white" />
          </button>

          {/* Rotation angle label */}
          {rotation % 360 !== 0 && (
            <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-[8px] text-blue-400 font-mono opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap">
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
  room, machineMap, manageMode, slotError,
  onDragHeader, onRename, onDelete, onAddSlot, onDeleteSlot, onToggleOrientation,
}: {
  room: CanvasRoom; machineMap: Record<string, Machine>; manageMode: boolean;
  slotError: { roomId: string; slotId: string } | null;
  onDragHeader: (e: React.MouseEvent) => void;
  onRename: (name: string) => void; onDelete: () => void;
  onAddSlot: () => void; onDeleteSlot: (id: string) => void;
  onToggleOrientation: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [nameVal, setNameVal] = useState(room.name);
  const orientation = room.orientation ?? 'horizontal';

  function commitRename() {
    setEditing(false);
    if (nameVal.trim()) onRename(nameVal.trim());
    else setNameVal(room.name);
  }

  return (
    <div
      style={{ position: 'absolute', left: room.x, top: room.y, width: room.width, height: room.height }}
      className="overflow-visible rounded-xl group/table"
    >
      {/* Background */}
      <div style={{ backgroundColor: room.color, borderRadius: '0.75rem', inset: 0, position: 'absolute', opacity: 0.22 }} />
      <div
        className="transition-colors"
        style={{ borderRadius: '0.75rem', inset: 0, position: 'absolute',
          border: manageMode ? '1px solid rgba(148,163,184,0.30)' : '1px solid rgba(148,163,184,0.15)',
        }}
      />

      {/* Header */}
      <div
        onMouseDown={manageMode ? onDragHeader : undefined}
        className={`relative flex items-center gap-1.5 px-2.5 py-1.5 border-b border-slate-600/20 ${manageMode ? 'cursor-grab active:cursor-grabbing' : ''}`}
        style={{ height: T_HEAD }}
      >
        {manageMode && <GripVertical size={11} className="text-slate-600 shrink-0" />}
        {editing ? (
          <input
            autoFocus value={nameVal}
            onChange={(e) => setNameVal(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') { setEditing(false); setNameVal(room.name); } }}
            className="flex-1 text-xs bg-transparent border-b border-blue-400 outline-none text-slate-100"
            onMouseDown={(e) => e.stopPropagation()}
          />
        ) : (
          <span
            className={`flex-1 min-w-0 text-xs font-semibold text-slate-200 truncate ${manageMode ? 'cursor-text' : ''}`}
            onDoubleClick={manageMode ? () => setEditing(true) : undefined}
          >
            {room.name}
          </span>
        )}
        {/* Slot count badge */}
        {!editing && (
          <span className="text-[9px] text-slate-500 bg-slate-800/50 px-1.5 py-0.5 rounded font-mono shrink-0">
            {room.slots.length}
          </span>
        )}
        {manageMode && (
          <div className="flex items-center gap-0.5 shrink-0" onMouseDown={(e) => e.stopPropagation()}>
            <button
              onClick={onToggleOrientation}
              title={orientation === 'horizontal' ? 'Switch to vertical' : 'Switch to horizontal'}
              className="p-0.5 text-slate-600 hover:text-blue-400 transition-colors"
            >
              {orientation === 'horizontal' ? <ArrowUpDown size={11} /> : <ArrowLeftRight size={11} />}
            </button>
            <button onClick={onAddSlot} title="Add slot" className="p-0.5 text-slate-600 hover:text-emerald-400 transition-colors"><Plus size={11} /></button>
            <button onClick={onDelete} title="Delete table" className="p-0.5 text-slate-600 hover:text-red-400 transition-colors"><Trash2 size={11} /></button>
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
              machine={realId ? machineMap[realId] : undefined}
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

function SlotBox({ slot, roomId, machine, isPending, isPendingOut, manageMode, hasError, onDelete }: {
  slot: CanvasSlot; roomId: string; machine?: Machine; isPending: boolean; isPendingOut: boolean;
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

  const cpu = liveMetrics?.cpuPct ?? null;
  const ram = liveMetrics?.ramPct ?? null;
  const statusDot = status === 'Online' ? 'bg-emerald-400 shadow-[0_0_4px_#34d399]' : status === 'Pending' ? 'bg-amber-400' : 'bg-slate-600';
  const isOnline  = status === 'Online';

  // ── Empty slot ──────────────────────────────────────────────────────────────
  if (!machine) {
    return (
      <div
        ref={setNodeRef}
        style={{ position: 'absolute', left: slot.x, top: slot.y, width: SLOT_W, height: SLOT_H }}
        className="relative group"
      >
        <div
          className={`w-full h-full rounded-lg border-2 border-dashed transition-all flex flex-col items-center justify-center gap-1
            ${isOver
              ? 'border-blue-500/60 bg-blue-900/15'
              : 'border-slate-700/35 bg-slate-900/15 hover:border-slate-600/50'}`}
        >
          {isOver ? (
            <>
              <div className="w-5 h-5 rounded-full bg-blue-500/15 border border-blue-500/40 flex items-center justify-center">
                <Plus size={9} className="text-blue-400" />
              </div>
              <span className="text-[8px] text-blue-400/80">Drop here</span>
            </>
          ) : (
            <>
              <Monitor size={9} className="text-slate-700/60" />
              <span className="text-[8px] text-slate-700/60">Empty</span>
            </>
          )}
        </div>
        {hasError && (
          <span className="absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap text-[9px] text-red-400 bg-slate-900 border border-red-700/40 rounded px-1.5 py-0.5 z-20 pointer-events-none">
            Unassign machine first
          </span>
        )}
        {manageMode && (
          <button
            onClick={onDelete}
            className="absolute z-10 flex items-center justify-center w-4 h-4 transition-opacity bg-red-600 rounded-full opacity-0 -top-1.5 -right-1.5 group-hover:opacity-100 hover:bg-red-500"
          >
            <Trash2 size={7} className="text-white" />
          </button>
        )}
      </div>
    );
  }

  // ── Occupied slot ───────────────────────────────────────────────────────────
  const cpuColor = cpu == null ? '#475569' : cpu > 80 ? '#f87171' : cpu > 60 ? '#fbbf24' : '#34d399';
  const ramColor = ram == null ? '#475569' : ram > 80 ? '#f87171' : ram > 60 ? '#fbbf24' : '#60a5fa';

  // In manage/edit mode suppress hover cards — they interfere with drag interactions
  if (manageMode) {
    return (
      <div
        ref={setNodeRef}
        style={{ position: 'absolute', left: slot.x, top: slot.y, width: SLOT_W, height: SLOT_H }}
        className="cursor-default group"
      >
        <div
          ref={setDragRef}
          className={`w-full h-full rounded-lg border-2 flex flex-col overflow-hidden transition-all
            ${isOver     ? 'border-blue-400 shadow-[0_0_8px_rgba(59,130,246,0.3)]'
            : isLocked   ? 'border-amber-700/40'
            : 'border-slate-700/55 hover:border-slate-500/80'
            } cursor-grab active:cursor-grabbing`}
          style={{ backgroundColor: '#0f172a', opacity: isDragging ? 0.35 : 1 }}
          {...(!isPending ? { ...dragAttrs, ...dragListeners } : {})}
        >
          <div className="flex items-center gap-1 px-1.5 pt-1 pb-0.5 bg-slate-900/60 shrink-0">
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusDot} ${isOnline ? 'animate-pulse' : ''}`} />
            <span className="text-[8px] font-mono text-slate-400 truncate flex-1 leading-none">
              {machine.hostname.length > 11 ? machine.hostname.slice(0, 10) + '…' : machine.hostname}
            </span>
          </div>
          {isLocked ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-0.5 px-1 bg-amber-950/10">
              <span className="text-[7px] font-semibold leading-none" style={{ color: isPending ? '#f59e0b' : '#38bdf8' }}>
                {isPending ? '⏳ Pending' : '↗ Moving'}
              </span>
            </div>
          ) : (
            <div className="flex-1 px-1.5 pb-1 flex flex-col justify-end gap-0.5">
              <div className="space-y-px">
                <div className="flex justify-between">
                  <span className="text-[7px] text-slate-600">CPU</span>
                  <span className="text-[7px] font-mono" style={{ color: cpuColor }}>{cpu != null ? `${cpu}%` : '—'}</span>
                </div>
                <div className="h-[3px] bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full transition-all rounded-full" style={{ width: `${cpu ?? 0}%`, backgroundColor: cpuColor }} />
                </div>
              </div>
              <div className="space-y-px">
                <div className="flex justify-between">
                  <span className="text-[7px] text-slate-600">RAM</span>
                  <span className="text-[7px] font-mono" style={{ color: ramColor }}>{ram != null ? `${ram}%` : '—'}</span>
                </div>
                <div className="h-[3px] bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full transition-all rounded-full" style={{ width: `${ram ?? 0}%`, backgroundColor: ramColor }} />
                </div>
              </div>
            </div>
          )}
          <div className="h-1.5 bg-slate-800/50 flex items-center justify-center shrink-0">
            <div className="w-8 h-0.5 bg-slate-700/80 rounded-full" />
          </div>
        </div>
        {hasError && (
          <span className="absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap text-[9px] text-red-400 bg-slate-900 border border-red-700/40 rounded px-1.5 py-0.5 z-20 pointer-events-none">
            Unassign machine first
          </span>
        )}
      </div>
    );
  }

  return (
    <HoverCard openDelay={400} closeDelay={100}>
      <HoverCardTrigger asChild>
        <div
          ref={setNodeRef}
          style={{ position: 'absolute', left: slot.x, top: slot.y, width: SLOT_W, height: SLOT_H }}
          className="cursor-default group"
        >
          <div
            ref={setDragRef}
            className={`w-full h-full rounded-lg border-2 flex flex-col overflow-hidden transition-all
              ${isOver     ? 'border-blue-400 shadow-[0_0_8px_rgba(59,130,246,0.3)]'
              : isLocked   ? 'border-amber-700/40'
              : 'border-slate-700/55 hover:border-slate-500/80'
              }
              ${manageMode && !isLocked ? 'cursor-grab active:cursor-grabbing' : ''}`}
            style={{ backgroundColor: '#0f172a', opacity: isDragging ? 0.35 : 1 }}
            {...(manageMode && machine && !isPending ? { ...dragAttrs, ...dragListeners } : {})}
          >
            {/* Top bar */}
            <div className="flex items-center gap-1 px-1.5 pt-1 pb-0.5 bg-slate-900/60 shrink-0">
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusDot} ${isOnline ? 'animate-pulse' : ''}`} />
              <span className="text-[8px] font-mono text-slate-400 truncate flex-1 leading-none">
                {machine.hostname.length > 11 ? machine.hostname.slice(0, 10) + '…' : machine.hostname}
              </span>
            </div>

            {/* Body */}
            {isLocked ? (
              /* Pending state — amber overlay */
              <div className="flex-1 flex flex-col items-center justify-center gap-0.5 px-1 bg-amber-950/10">
                <span className="text-[7px] font-semibold leading-none" style={{ color: isPending ? '#f59e0b' : '#38bdf8' }}>
                  {isPending ? '⏳ Pending' : '↗ Moving'}
                </span>
                <span className="text-[6px] text-slate-600 text-center leading-tight mt-0.5">
                  {isPending ? 'Task in progress' : 'Being unassigned'}
                </span>
              </div>
            ) : (
              /* Normal metrics */
              <div className="flex-1 px-1.5 pb-1 flex flex-col justify-end gap-0.5">
                <div className="space-y-px">
                  <div className="flex justify-between">
                    <span className="text-[7px] text-slate-600">CPU</span>
                    <span className="text-[7px] font-mono" style={{ color: cpuColor }}>{cpu != null ? `${cpu}%` : '—'}</span>
                  </div>
                  <div className="h-[3px] bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full transition-all rounded-full" style={{ width: `${cpu ?? 0}%`, backgroundColor: cpuColor }} />
                  </div>
                </div>
                <div className="space-y-px">
                  <div className="flex justify-between">
                    <span className="text-[7px] text-slate-600">RAM</span>
                    <span className="text-[7px] font-mono" style={{ color: ramColor }}>{ram != null ? `${ram}%` : '—'}</span>
                  </div>
                  <div className="h-[3px] bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full transition-all rounded-full" style={{ width: `${ram ?? 0}%`, backgroundColor: ramColor }} />
                  </div>
                </div>
              </div>
            )}

            {/* Monitor stand notch */}
            <div className="h-1.5 bg-slate-800/50 flex items-center justify-center shrink-0">
              <div className="w-8 h-0.5 bg-slate-700/80 rounded-full" />
            </div>
          </div>

          {hasError && (
            <span className="absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap text-[9px] text-red-400 bg-slate-900 border border-red-700/40 rounded px-1.5 py-0.5 z-20 pointer-events-none">
              Unassign machine first
            </span>
          )}
        </div>
      </HoverCardTrigger>

      <HoverCardContent side="right" className="w-60 p-0 bg-[#0d1625] border-slate-700/60 shadow-xl">
        {/* Header */}
        <div className="px-3 pt-3 pb-2 border-b border-slate-700/40 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-100 truncate">{machine.hostname}</p>
            <p className="text-[10px] text-slate-500 font-mono mt-0.5">{machine.ipAddress ?? machine.macAddress}</p>
          </div>
          <Badge
            variant="outline"
            className={`text-[9px] px-1.5 py-0 h-auto shrink-0 border
              ${status === 'Online'  ? 'border-emerald-700/50 text-emerald-400 bg-emerald-900/20'
              : status === 'Pending' ? 'border-amber-700/50 text-amber-400 bg-amber-900/20'
              :                        'border-slate-600/50 text-slate-400 bg-slate-800/40'}`}
          >
            <span className={`w-1 h-1 rounded-full mr-1 shrink-0 inline-block ${statusDot}`} />
            {status ?? 'Offline'}
          </Badge>
        </div>
        {/* Metrics grid */}
        <div className="px-3 py-2.5 grid grid-cols-2 gap-1.5">
          <MetricRow icon={Cpu}         label="CPU"  value={liveMetrics?.cpuPct  != null ? `${liveMetrics.cpuPct}%`      : '—'} />
          <MetricRow icon={MemoryStick} label="RAM"  value={liveMetrics?.ramPct  != null ? `${liveMetrics.ramPct}%`      : '—'} />
          <MetricRow icon={HardDrive}   label="Disk" value={liveMetrics?.diskGb  != null ? `${liveMetrics.diskGb} GB`    : '—'} />
          <MetricRow icon={ArrowUp}     label="Up"   value={liveMetrics?.netUp   != null ? `${liveMetrics.netUp} kb/s`   : '—'} />
          <MetricRow icon={ArrowDown}   label="Down" value={liveMetrics?.netDown != null ? `${liveMetrics.netDown} kb/s` : '—'} />
          <MetricRow icon={User}        label="User" value={machine.assignedEmployeeName ?? 'Unassigned'} />
        </div>
        {/* System info */}
        {(machine.os || machine.cpu) && (
          <div className="px-3 pb-2 border-t border-slate-700/30 pt-2 space-y-0.5">
            {machine.os  && <p className="text-[10px] text-slate-500 truncate">{machine.os}</p>}
            {machine.cpu && <p className="text-[10px] text-slate-500 truncate">{machine.cpu}</p>}
          </div>
        )}
        {/* CTA */}
        <div className="px-3 pb-3">
          <button
            onClick={() => navigate(`/machines/${machine.id}`)}
            className="w-full px-3 py-1.5 text-xs text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
          >
            View details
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
      <span className="text-[10px] text-slate-500 flex-1">{label}</span>
      <span className="text-[10px] text-slate-300 font-mono">{value}</span>
    </div>
  );
}
