import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { downloadCsv, parseCsv } from '@/lib/csv';

const MAX_ROWS = 1000;

interface Props {
  name: string;
  columns: string[];
  rows: Record<string, unknown>[];
  /** Saves one row. Leave out to offer export only. */
  importRow?: (row: Record<string, string>) => Promise<unknown>;
  onImported?: () => void;
}

export function CsvTools({ name, columns, rows, importRow, onImported }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [failed, setFailed] = useState<{ line: number; reason: string }[]>([]);
  const [added, setAdded] = useState(0);

  async function importFile(file: File) {
    const data = parseCsv(await file.text());
    const missing = data.length ? [columns[0]].filter((c) => !(c in data[0])) : [];
    if (data.length === 0 || missing.length) {
      toast.error(data.length === 0 ? 'This file has no rows.' : `The first line must have the column names, such as "${columns.join(', ')}".`);
      return;
    }
    if (data.length > MAX_ROWS) { toast.error(`Import at most ${MAX_ROWS} rows at a time.`); return; }

    const errors: typeof failed = [];
    for (const [i, row] of data.entries()) {
      setProgress(`${i + 1} / ${data.length}`);
      try { await importRow!(row); }
      catch (e) { errors.push({ line: i + 2, reason: e instanceof Error ? e.message : 'Could not be saved' }); }
    }
    setProgress(null);
    onImported?.();
    setAdded(data.length - errors.length);
    setFailed(errors);
    if (errors.length === 0) toast.success(`Imported: ${data.length}`);
  }

  return (
    <>
      {importRow && (
        <>
          <Button variant="outline" size="sm" disabled={!!progress} onClick={() => input.current?.click()}>
            <Upload size={12} /> {progress ?? 'Import'}
          </Button>
          <input
            ref={input} type="file" accept=".csv,text/csv" className="hidden" aria-label={`Import ${name} from CSV`}
            onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void importFile(file); }}
          />
        </>
      )}
      <Button variant="outline" size="sm" onClick={() => downloadCsv(name, columns, rows)}>
        <Download size={12} /> Export
      </Button>

      <Dialog open={failed.length > 0} onOpenChange={(open) => { if (!open) setFailed([]); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Not imported: {failed.length}</DialogTitle>
            <DialogDescription>Added: {added}. Fix these lines and import only them again.</DialogDescription>
          </DialogHeader>
          <ul className="space-y-1 overflow-y-auto text-xs max-h-64">
            {failed.map((f) => <li key={f.line}><span className="font-medium">Line {f.line}:</span> {f.reason}</li>)}
          </ul>
          <DialogFooter><Button size="sm" onClick={() => setFailed([])}>Close</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
