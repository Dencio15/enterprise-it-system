/** Spreadsheets run cells that start with these, so exported text gets a leading apostrophe. */
const FORMULA = /^[=+\-@\t\r]/;

export function toCsv(columns: string[], rows: Record<string, unknown>[]): string {
  const cell = (value: unknown) => {
    let text = value == null ? '' : String(value);
    if (FORMULA.test(text)) text = `'${text}`;
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return [columns, ...rows.map((r) => columns.map((c) => r[c]))].map((line) => line.map(cell).join(',')).join('\r\n');
}

/** First line is the header. Values are trimmed; empty lines are skipped. */
export function parseCsv(text: string): Record<string, string>[] {
  const lines: string[][] = [];
  let line: string[] = [], cell = '', quoted = false;
  const endCell = () => { line.push(cell); cell = ''; };
  const endLine = () => { endCell(); if (line.some((c) => c.trim())) lines.push(line); line = []; };
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (src[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    }
    else if (ch === '"' && cell === '') quoted = true;
    else if (ch === ',') endCell();
    else if (ch === '\n') endLine();
    else if (ch !== '\r') cell += ch;
  }
  endLine();
  const [header = [], ...rows] = lines;
  return rows.map((r) => Object.fromEntries(header.map((h, i) => {
    const value = (r[i] ?? '').trim();
    return [h.trim(), value.startsWith("'") && FORMULA.test(value.slice(1)) ? value.slice(1) : value];
  })));
}

export function downloadCsv(name: string, columns: string[], rows: Record<string, unknown>[]) {
  // The BOM makes Excel read names with accents correctly
  const url = URL.createObjectURL(new Blob(['\uFEFF' + toCsv(columns, rows)], { type: 'text/csv' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: `${name}.csv` });
  link.click();
  URL.revokeObjectURL(url);
}
