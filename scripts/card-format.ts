/** Canonical card JSON layout, shared by `npm run format` and `npm run art`. */
const ORDER = ['id', 'name', 'say', 'type', 'firstSeen', 'tagline', 'intro', 'introPicture', 'aliases', 'images', 'art', 'chips', 'facts', 'links', 'sources'];
const INNER = ['id', 'kind', 'value', 'text', 'src', 'to', 'relation', 'since', 'book', 'chapter'];

function sortKeys(v: unknown, order: string[]): unknown {
  if (Array.isArray(v)) return v.map((x) => sortKeys(x, INNER));
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    const keys = Object.keys(o).sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
    return Object.fromEntries(keys.map((k) => [k, sortKeys(o[k], INNER)]));
  }
  return v;
}

function fmt(v: unknown, indent = ''): string {
  const flat = JSON.stringify(v, null, 1).replace(/\n\s*/g, ' ').replace(/\[ /g, '[').replace(/ \]/g, ']');
  if (indent && flat.length + indent.length <= 150) return flat.replace(/\{ /g, '{ ').replace(/ \}/g, ' }');
  if (Array.isArray(v)) {
    if (!v.length) return '[]';
    return `[\n${v.map((x) => indent + '  ' + fmt(x, indent + '  ')).join(',\n')}\n${indent}]`;
  }
  if (v && typeof v === 'object') {
    const e = Object.entries(v);
    return `{\n${e.map(([k, x]) => `${indent}  ${JSON.stringify(k)}: ${fmt(x, indent + '  ')}`).join(',\n')}\n${indent}}`;
  }
  return JSON.stringify(v);
}

/** The file contents for a card object, in canonical key order and layout. */
export function formatCard(card: unknown): string {
  return fmt(sortKeys(card, ORDER)) + '\n';
}
