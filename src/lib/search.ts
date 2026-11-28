/**
 * Client-side search over names, aliases (incl. audiobook mishearings) and
 * taglines. Ranking: exact name/alias → prefix → fuzzy/sound-alike → tagline.
 *
 * Spoiler rules: hidden aliases of a card are never indexed. A card the reader
 * has not met yet can match, but only ever comes back as a locked tile.
 */
import MiniSearch from 'minisearch';
import { isUnlocked, searchableNames, tileView, type Access, type Dataset, type TileView } from './spoilers';

export type Tier = 0 | 1 | 2 | 3; // exact, prefix, fuzzy, tagline

export interface SearchHit {
  tier: Tier;
  score: number;
  tile: TileView;
}

export function normalize(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Rough "sounds like" key so audiobook spellings land: "kwa tin" ≈ "quatin", "mordekai" ≈ "mordecai". */
export function soundKey(s: string): string {
  let k = normalize(s).replace(/ /g, '');
  k = k
    .replace(/ph/g, 'f')
    .replace(/qu/g, 'kw')
    .replace(/q/g, 'k')
    .replace(/ck/g, 'k')
    .replace(/c(?=[eiy])/g, 's')
    .replace(/c/g, 'k')
    .replace(/x/g, 'ks')
    .replace(/z/g, 's')
    .replace(/wh/g, 'w')
    .replace(/gh/g, 'g')
    .replace(/th/g, 't')
    .replace(/y/g, 'i')
    .replace(/ee|ea|ie/g, 'i')
    .replace(/oo|ou/g, 'u')
    .replace(/([aeiou])h/g, '$1')
    .replace(/(.)\1+/g, '$1');
  return k;
}

interface Doc {
  idx: number;
  names: string;
  sound: string;
  tagline: string;
}

export interface SearchIndex {
  ms: MiniSearch<Doc>;
  names: string[][]; // normalized names per card index
  unlocked: boolean[];
  access: Access;
  ds: Dataset;
}

export function buildIndex(ds: Dataset, access: Access): SearchIndex {
  const ms = new MiniSearch<Doc>({
    idField: 'idx',
    fields: ['names', 'sound', 'tagline'],
    storeFields: [],
    processTerm: (t) => normalize(t) || null,
    tokenize: (s) => s.split(/\s+/),
  });
  const names: string[][] = [];
  const unlocked: boolean[] = [];
  const docs: Doc[] = ds.cards.map((card, idx) => {
    const n = searchableNames(ds, card, access).map(normalize).filter(Boolean);
    names[idx] = n;
    const open = isUnlocked(ds, card, access);
    unlocked[idx] = open;
    return {
      idx,
      names: n.join(' '),
      sound: n.map(soundKey).join(' '),
      // Taglines of locked cards are not searchable: they would confirm too much.
      tagline: open ? normalize(card.tagline) : '',
    };
  });
  ms.addAll(docs);
  return { ms, names, unlocked, access, ds };
}

function tierFor(idx: SearchIndex, i: number, q: string, fields: Set<string>): Tier {
  const names = idx.names[i]!;
  const qs = q.replace(/ /g, '');
  if (names.some((n) => n === q || n.replace(/ /g, '') === qs)) return 0;
  if (names.some((n) => n.startsWith(q) || n.split(' ').some((w) => w.startsWith(q)))) return 1;
  if (fields.has('names') || fields.has('sound')) return 2;
  return 3;
}

export function search(idx: SearchIndex, query: string, opts: { loose?: boolean } = {}): SearchHit[] {
  const q = normalize(query);
  if (!q) return [];
  const loose = !!opts.loose;
  const fuzzy = (term: string) => (term.length <= 3 ? 0 : term.length <= 5 ? 1 : loose ? 0.4 : 0.25);
  const found = new Map<number, { score: number; fields: Set<string> }>();
  const add = (id: number, score: number, fields: string[]) => {
    const cur = found.get(id) ?? { score: 0, fields: new Set<string>() };
    cur.score += score;
    fields.forEach((f) => cur.fields.add(f));
    found.set(id, cur);
  };

  for (const r of idx.ms.search(q, {
    prefix: (term) => term.length >= 2,
    fuzzy,
    combineWith: 'OR',
    boost: { names: 3, sound: 1.5, tagline: 0.6 },
  })) {
    add(r.id as number, r.score, Object.values(r.match).flat());
  }
  // Whole-query sound-alike match ("kwa tin" → "kwatin").
  const sk = soundKey(q);
  if (sk.length >= 3) {
    for (const r of idx.ms.search(sk, { fields: ['sound'], prefix: true, fuzzy: sk.length <= 4 ? 1 : loose ? 0.4 : 0.3 })) {
      add(r.id as number, r.score * 1.5, ['sound']);
    }
  }

  const hits: SearchHit[] = [];
  for (const [i, { score, fields }] of found) {
    const card = idx.ds.cards[i]!;
    const tier = tierFor(idx, i, q, fields);
    // A locked card may only surface through its (first-appearance) names, never via tagline.
    if (!idx.unlocked[i] && tier === 3) continue;
    hits.push({ tier, score, tile: tileView(idx.ds, card, idx.access) });
  }
  hits.sort((a, b) => a.tier - b.tier || b.score - a.score);
  return hits;
}
