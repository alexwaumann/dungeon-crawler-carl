/**
 * Client-side search over names, aliases (incl. audiobook mishearings) and
 * taglines. Ranking: exact name/alias → prefix → fuzzy/sound-alike → tagline.
 *
 * Spoiler rules: hidden aliases of a card are never indexed. A card the reader
 * has not met yet can match, but comes back as a locked tile. The one exception:
 * a card from the chapter she is reading, when she typed its whole name, comes
 * back as an introduction (see `typedWhole`).
 */
import MiniSearch from 'minisearch';
import { isUnlocked, searchableNames, tileView, type Access, type Dataset, type TileView } from './spoilers';

export type Tier = 0 | 1 | 2 | 3; // exact, prefix, fuzzy, tagline

export interface SearchHit {
  tier: Tier;
  score: number;
  tile: TileView;
  /** Matched only some of the query's words (the all-words search found nothing). */
  partial?: boolean;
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

/** A whole name is at least this long before typing it opens anything. */
const TYPED_MIN = 3;

/**
 * Did the reader type one of this card's names in full (or a spelling that sounds the same)?
 * Part of a name, a prefix or a near miss does not count.
 */
export function typedWhole(names: string[], query: string): boolean {
  const raw = normalize(query);
  const qs = [raw, queryTerms(raw).join(' ')].map((x) => x.replace(/ /g, '')).filter((x) => x.length >= TYPED_MIN);
  if (!qs.length) return false;
  const sounds = qs.filter((x) => x.length > TYPED_MIN).map(soundKey);
  return names.some((n) => {
    const flat = normalize(n).replace(/ /g, '');
    return qs.includes(flat) || (flat.length > TYPED_MIN && sounds.includes(soundKey(flat)));
  });
}

function tierFor(idx: SearchIndex, i: number, q: string, fields: Set<string>): Tier {
  const names = idx.names[i]!;
  const qs = q.replace(/ /g, '');
  if (names.some((n) => n === q || n.replace(/ /g, '') === qs)) return 0;
  if (names.some((n) => n.startsWith(q) || n.split(' ').some((w) => w.startsWith(q)))) return 1;
  if (fields.has('names') || fields.has('sound')) return 2;
  return 3;
}

/**
 * Filler words dropped from multi-word queries ("the llama things" → "llama").
 * A query made only of these is searched as typed.
 */
export const STOP_WORDS = new Set([
  'a', 'an', 'the', 'of', 'and', 'or', 'in', 'on', 'at', 'to', 'for', 'from', 'with', 'by', 'about', 'like',
  'is', 'are', 'was', 'were', 'be', 'it', 'its', 'this', 'that', 'these', 'those', 'his', 'her', 'their',
  'who', 'what', 'which', 'one', 'ones', 'some', 'thing', 'things', 'stuff', 'guy', 'guys', 'person', 'people',
]);

/** The words that carry meaning: filler dropped from multi-word queries, unless nothing would be left. */
export function queryTerms(q: string): string[] {
  const words = q.split(' ').filter(Boolean);
  if (words.length < 2) return words;
  const kept = words.filter((w) => !STOP_WORDS.has(w));
  return kept.length ? kept : words;
}

/** Every one-swap spelling of a word of 5+ letters ("dount" → "donut", …): catches a transposed pair. */
export function transpositions(term: string): string[] {
  if (term.length < 5) return [];
  const out = new Set<string>();
  for (let i = 0; i < term.length - 1; i++) {
    if (term[i] === term[i + 1]) continue;
    out.add(term.slice(0, i) + term[i + 1] + term[i] + term.slice(i + 2));
  }
  return [...out];
}

type Found = Map<number, { score: number; fields: Set<string> }>;

function runQuery(idx: SearchIndex, terms: string[], combineWith: 'AND' | 'OR', loose: boolean): Found {
  const fuzzy = (term: string) => (term.length <= 3 ? 0 : term.length <= 5 ? 1 : loose ? 0.4 : 0.25);
  const found: Found = new Map();
  const add = (id: number, score: number, fields: string[]) => {
    const cur = found.get(id) ?? { score: 0, fields: new Set<string>() };
    cur.score += score;
    fields.forEach((f) => cur.fields.add(f));
    found.set(id, cur);
  };
  // Each word may also match a name with two neighbouring letters swapped (exact names only, so it adds no noise).
  const termQuery = (t: string) => {
    const swaps = transpositions(t);
    return swaps.length ? { combineWith: 'OR' as const, queries: [t, { combineWith: 'OR' as const, queries: swaps, fields: ['names'], prefix: false, fuzzy: 0 }] } : t;
  };
  for (const r of idx.ms.search(
    { combineWith, queries: terms.map(termQuery) },
    { prefix: (term) => term.length >= 2, fuzzy, boost: { names: 3, sound: 1.5, tagline: 0.6 } },
  )) {
    add(r.id as number, r.score, Object.values(r.match).flat());
  }
  // Whole-query sound-alike match ("kwa tin" → "kwatin").
  const sk = soundKey(terms.join(' '));
  if (sk.length >= 3) {
    for (const r of idx.ms.search(sk, { fields: ['sound'], prefix: true, fuzzy: sk.length <= 4 ? 1 : loose ? 0.4 : 0.3 })) {
      add(r.id as number, r.score * 1.5, ['sound']);
    }
  }
  return found;
}

export function search(idx: SearchIndex, query: string, opts: { loose?: boolean } = {}): SearchHit[] {
  const raw = normalize(query);
  if (!raw) return [];
  const loose = !!opts.loose;
  const terms = queryTerms(raw);
  const q = terms.join(' ');

  const toHits = (found: Found, partial: boolean): SearchHit[] => {
    const hits: SearchHit[] = [];
    for (const [i, { score, fields }] of found) {
      const card = idx.ds.cards[i]!;
      const tier = Math.min(tierFor(idx, i, raw, fields), tierFor(idx, i, q, fields)) as Tier;
      // A locked card may only surface through its (first-appearance) names, never via tagline.
      if (!idx.unlocked[i] && tier === 3) continue;
      const tile = tileView(idx.ds, card, idx.access, !partial && typedWhole(idx.names[i]!, query));
      // When only some of the words match, hidden cards stay out: one stray word must not fill the page with locked tiles.
      if (partial && tile.locked) continue;
      hits.push({ tier, score, tile, ...(partial ? { partial } : {}) });
    }
    hits.sort((a, b) => a.tier - b.tier || b.score - a.score);
    return hits;
  };

  // Every remaining word must match; only if nothing does, fall back to any word.
  const all = toHits(runQuery(idx, terms, 'AND', loose), false);
  if (all.length || terms.length === 1) return all;
  return toHits(runQuery(idx, terms, 'OR', loose), true);
}
