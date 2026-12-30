/** "Machine.KeyReset" and "PasswordChanged" both become readable words. */
export const words = (text: string) =>
  text.replace(/\./g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/^./, (c) => c.toUpperCase());

/** Details are JSON: an object, or one text like "username=ana role=HR". Text without a name gets an empty one. */
export function detailPairs(json: string | null): [name: string, value: string][] {
  if (!json) return [];
  let value: unknown = json;
  try { value = JSON.parse(json); } catch { /* plain text from before */ }
  if (value && typeof value === 'object') return Object.entries(value).map(([k, v]) => [k, String(v ?? '')]);
  const text = String(value);
  const pairs = [...text.matchAll(/(\w+)=(.*?)(?=\s+\w+=|$)/gs)].map((m): [string, string] => [m[1], m[2]]);
  return pairs.length ? pairs : [['', text]];
}
