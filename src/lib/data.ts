/** Browser: decode the card payload once and build the runtime dataset. */
import payload from 'virtual:dcc-data';
import type { Book, Card } from './schema';
import { buildDataset, type Dataset } from './spoilers';

let cached: Dataset | undefined;

export function getData(): Dataset {
  if (cached) return cached;
  const bin = atob(payload);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const { books, cards } = JSON.parse(new TextDecoder().decode(bytes)) as { books: Book[]; cards: Card[] };
  cached = buildDataset(books, cards);
  return cached;
}
