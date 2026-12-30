import { useEffect, useRef, useState } from 'react';
import type { RemoteAllowedPayload, RemoteEndedPayload, RemoteInputEvent } from '@enterprise-it/shared';
import { Eye, MonitorSmartphone, MousePointer2 } from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { request } from '@/lib/api-client';
import { useAuthStore } from '@/store/authStore';
import { useMachineStore } from '@/store/machineStore';

interface Session { id: string; control: boolean }

export function RemoteAccess({ machineId, hostname, online }: { machineId: string; hostname: string; online: boolean }) {
  const [asking, setAsking] = useState(false);
  const [control, setControl] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const token = useAuthStore((s) => s.token);
  const hub = useMachineStore((s) => s.hubConnection);

  async function start() {
    if (!hub?.connectionId) throw new Error('No live connection to the server. Try again in a moment.');
    const { sessionId } = await request<{ sessionId: string }>(`/api/machines/${machineId}/remote`,
      { method: 'POST', body: JSON.stringify({ control, connectionId: hub.connectionId }) }, token);
    setSession({ id: sessionId, control });
  }

  return (
    <>
      <Button variant="outline" size="sm" disabled={!online} onClick={() => setAsking(true)}><MonitorSmartphone size={13} /> Remote access</Button>
      <ConfirmDialog open={asking} onClose={() => setAsking(false)} title={`Connect to ${hostname}?`} action="Ask to connect" safe onConfirm={start}>
        The person at the PC sees your name and has 30 seconds to allow it. They can stop it at any time. It is written in the audit log.
        <fieldset className="mt-4 space-y-2 text-foreground">
          <legend className="sr-only">What you want to do</legend>
          {([[false, 'View only', 'You see the screen. Your mouse and keyboard do nothing there.'], [true, 'View and control', 'You also use its mouse and keyboard.']] as const).map(([value, name, text]) => (
            <label key={name} className="flex items-start gap-2 p-2 border rounded-md cursor-pointer border-input has-[:checked]:border-blue-500">
              <input type="radio" name="remote-mode" className="mt-1" checked={control === value} onChange={() => setControl(value)} />
              <span>{name}<span className="block text-xs text-muted-foreground">{text}</span></span>
            </label>
          ))}
        </fieldset>
      </ConfirmDialog>
      {session && <RemoteViewer key={session.id} machineId={machineId} hostname={hostname} session={session} onClose={() => setSession(null)} />}
    </>
  );
}

function RemoteViewer({ machineId, hostname, session, onClose }: { machineId: string; hostname: string; session: Session; onClose: () => void }) {
  const [phase, setPhase] = useState<'asking' | 'live' | 'ended'>('asking');
  const [reason, setReason] = useState('');
  const [stuck, setStuck] = useState(false);
  const image = useRef<HTMLImageElement>(null);
  // The connection it was started on: after a reconnect the server has already ended the session
  const [hub] = useState(() => useMachineStore.getState().hubConnection);
  const connected = useMachineStore((s) => s.hubConnection === hub);
  const leaving = useRef<ReturnType<typeof setTimeout>>();
  const over = phase === 'ended' || !connected;

  useEffect(() => {
    if (!hub) return;
    clearTimeout(leaving.current);
    const onAllowed = (p: RemoteAllowedPayload) => {
      if (p.sessionId !== session.id) return;
      setPhase((now) => (now === 'asking' ? 'live' : now));
      hub.invoke('RemoteNext', machineId).catch(() => {});
    };
    const onEnded = (p: RemoteEndedPayload) => {
      if (p.sessionId !== session.id) return;
      setReason(p.reason);
      setPhase('ended');
    };
    const onFrame = (id: string, base64: string) => {
      if (id !== session.id || !image.current) return;
      setStuck(false);
      image.current.src = `data:image/jpeg;base64,${base64}`;
    };
    hub.on('RemoteAllowed', onAllowed);
    hub.on('RemoteEnded', onEnded);
    hub.on('RemoteFrame', onFrame);
    return () => {
      hub.off('RemoteAllowed', onAllowed);
      hub.off('RemoteEnded', onEnded);
      hub.off('RemoteFrame', onFrame);
      // Leaving the page ends it. Delayed, because React's dev mode unmounts and mounts once at the start.
      leaving.current = setTimeout(() => { hub.invoke('RemoteEnd', session.id).catch(() => {}); });
    };
  }, [hub, machineId, session.id]);

  // An agent from before remote access never answers
  useEffect(() => {
    if (phase !== 'asking') return;
    const timer = setTimeout(() => {
      setReason('The PC did not answer. Its agent may need an update.');
      setPhase('ended');
      hub?.invoke('RemoteEnd', session.id).catch(() => {});
    }, 40_000);
    return () => clearTimeout(timer);
  }, [phase, hub, session.id]);

  const next = () => { hub?.invoke('RemoteNext', machineId).catch(() => {}); };

  const waiting = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(waiting.current), []);
  function shown() {
    clearTimeout(waiting.current);
    waiting.current = setTimeout(() => setStuck(true), 5000);
    next();
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      {/* Escape belongs to the other PC while it is controlled, and a click beside the picture must not hang up */}
      <DialogContent className="flex flex-col max-w-none h-[calc(100dvh-2rem)] gap-0 p-0 overflow-hidden"
        onEscapeKeyDown={(e) => { if (!over) e.preventDefault(); }} onPointerDownOutside={(e) => e.preventDefault()}>
        <div className="flex items-center gap-3 px-4 py-2 pr-12 border-b border-slate-700 shrink-0">
          <DialogTitle>{hostname}</DialogTitle>
          <DialogDescription className="flex items-center flex-1 gap-1.5 text-xs">
            {session.control ? <MousePointer2 size={12} /> : <Eye size={12} />} {session.control ? 'View and control' : 'View only'}
          </DialogDescription>
          {!over && <Button size="sm" className="text-white bg-red-600 hover:bg-red-500" onClick={onClose}>{phase === 'asking' ? 'Cancel' : 'End session'}</Button>}
        </div>
        {over || phase === 'asking' ? (
          <div role="status" className="flex flex-col items-center justify-center flex-1 gap-3 px-6 text-sm text-center text-muted-foreground">
            <MonitorSmartphone size={32} className={over ? '' : 'motion-safe:animate-pulse text-blue-400'} />
            {over ? (
              <>
                <p className="text-foreground">Session ended</p>
                <p>{connected ? reason : 'The connection to the server was lost.'}</p>
                <Button size="sm" variant="outline" onClick={onClose}>Close</Button>
              </>
            ) : (
              <>
                <p className="text-foreground">Waiting for someone at {hostname} to allow it</p>
                <p>They have 30 seconds to answer.</p>
              </>
            )}
          </div>
        ) : (
          <Screen control={session.control} send={(events) => { hub?.invoke('RemoteInput', machineId, events).catch(() => {}); }}>
            <img ref={image} alt={`Screen of ${hostname}`} draggable={false} className="block max-w-full max-h-[calc(100dvh-8rem)]" onLoad={shown} onError={shown} />
          </Screen>
        )}
        {!over && phase === 'live' && stuck && (
          <p role="status" className="px-4 py-2 text-xs border-t shrink-0 text-amber-200 bg-amber-950/60 border-amber-700/50">
            No new picture for a few seconds. The PC may be locked or showing a Windows permission question, which cannot be seen from here.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Turns mouse and keyboard on the picture into events for the other PC. */
function Screen({ control, send, children }: { control: boolean; send: (events: RemoteInputEvent[]) => void; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const keys = useRef(new Set<string>());
  const buttons = useRef(new Set<number>());
  const move = useRef<RemoteInputEvent | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const sendNow = useRef(send);
  sendNow.current = send;

  useEffect(() => {
    if (control) box.current?.focus();
    return () => clearTimeout(timer.current);
  }, [control]);

  // The last position goes out first, so a click lands where the mouse is
  function emit(...events: RemoteInputEvent[]) {
    clearTimeout(timer.current);
    timer.current = undefined;
    const all = move.current ? [move.current, ...events] : events;
    move.current = null;
    if (all.length) sendNow.current(all);
  }

  function track(e: React.PointerEvent) {
    const r = e.currentTarget.getBoundingClientRect();
    const part = (v: number) => Math.min(1, Math.max(0, v));
    move.current = { kind: 'move', x: part((e.clientX - r.left) / r.width), y: part((e.clientY - r.top) / r.height) };
    timer.current ??= setTimeout(() => emit(), 30);
  }

  /** Nothing may stay pressed over there when this window loses the keyboard. */
  function release() {
    const events: RemoteInputEvent[] = [
      ...[...keys.current].map((code) => ({ kind: 'key' as const, code, down: false })),
      ...[...buttons.current].map((button) => ({ kind: 'up' as const, button })),
    ];
    keys.current.clear();
    buttons.current.clear();
    if (events.length) emit(...events);
  }

  function key(e: React.KeyboardEvent, down: boolean) {
    e.preventDefault();
    e.stopPropagation();
    if (!e.code) return;
    if (down) keys.current.add(e.code); else if (!keys.current.delete(e.code)) return;
    emit({ kind: 'key', code: e.code, down });
  }

  if (!control) return <div className="flex items-center justify-center flex-1 min-h-0 p-2 bg-black">{children}</div>;
  return (
    <div className="flex items-center justify-center flex-1 min-h-0 p-2 bg-black">
      <div ref={box} role="application" aria-label="Remote screen. Keys you press go to the other PC." tabIndex={0}
        className="flex max-w-full max-h-full outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        onKeyDown={(e) => key(e, true)} onKeyUp={(e) => key(e, false)} onBlur={release} onContextMenu={(e) => e.preventDefault()}
        onPointerMove={track}
        onPointerDown={(e) => {
          if (e.button > 2) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          track(e);
          buttons.current.add(e.button);
          emit({ kind: 'down', button: e.button });
        }}
        onPointerUp={(e) => { track(e); if (buttons.current.delete(e.button)) emit({ kind: 'up', button: e.button }); }}
        onWheel={(e) => emit({ kind: 'wheel', delta: Math.sign(e.deltaY) })}
      >
        {children}
      </div>
    </div>
  );
}
