import { useEffect } from 'react';
import { CheckCircle, XCircle, X } from 'lucide-react';
import { useTaskStore } from '@/store/taskStore';

export function TaskToast() {
  const { recentResults, dismissTask } = useTaskStore();

  // Auto-dismiss after 6 seconds
  useEffect(() => {
    if (recentResults.length === 0) return;
    const latest = recentResults[0];
    const timer = setTimeout(() => dismissTask(latest.taskId), 6000);
    return () => clearTimeout(timer);
  }, [recentResults, dismissTask]);

  if (recentResults.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-xs w-full">
      {recentResults.slice(0, 3).map((t) => {
        const ok = t.status === 'Completed';
        return (
          <div
            key={t.taskId}
            className={`flex items-start gap-3 px-4 py-3 rounded-xl border shadow-xl text-sm ${
              ok
                ? 'bg-emerald-900/80 border-emerald-700/50 text-emerald-100'
                : 'bg-red-900/80 border-red-700/50 text-red-100'
            }`}
          >
            {ok
              ? <CheckCircle size={16} className="text-emerald-400 shrink-0 mt-0.5" />
              : <XCircle    size={16} className="text-red-400 shrink-0 mt-0.5" />}
            <div className="flex-1 min-w-0">
              <p className="font-medium capitalize">{t.action} {ok ? 'succeeded' : 'failed'}</p>
              {t.output && <p className="text-xs opacity-70 truncate mt-0.5">{t.output}</p>}
            </div>
            <button onClick={() => dismissTask(t.taskId)} className="opacity-50 hover:opacity-100 transition-opacity">
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
