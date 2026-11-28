/**
 * Leak check: for a sample of reader positions, compute exactly what the UI
 * would get (card views, link tiles, search hits) and assert that nothing
 * tagged for later is in it. Runs as part of `npm run validate`.
 *
 * What is scanned: only authored *content* that reaches the screen (names,
 * taglines, aliases, chip values, fact texts, card ids, which appear in URLs,
 * and image file names). Fixed UI vocabulary (chip kinds, relation labels,
 * card types, "Spoiler until …" labels) is the same for every reader and
 * cannot carry a secret, so it is not scanned. Fact ids are only used as
 * render keys and storage keys, never displayed, so they are not scanned
 * either (CONTENT.md still forbids spoilers in them).
 *
 * How it matches: hidden strings are compared as whole words or phrases after
 * normalising case, accents and punctuation, with an optional plural "s"/"es"
 * ("Hekla" is found in "Hekla's" and "Heklas", "race" is not found in
 * "Grace", "mana" not in "manager"). Visible card text is scanned too, so a
 * later name written into another card's early fact is caught.
 *
 * What is matched where:
 * - a hidden name, alias or fact text: anywhere on screen, as a phrase;
 * - a hidden image: anywhere on screen, as the exact file name;
 * - a hidden chip value: on its own card (chip slots and text). Chip values
 *   are attributes of their card ("Alive", "Cat", 12); the same word on some
 *   other card says nothing about this one. A later race or class name is
 *   also carried as a dated alias, so it is caught anywhere through that.
 */
import { buildIndex, search } from './search';
import {
  cardKey,
  chaptersIn,
  sinceTuple,
  isSafe,
  isUnlocked,
  searchableNames,
  sinceLE,
  tileView,
  viewCard,
  type Access,
  type CardView,
  type Dataset,
  type LockedCardView,
  type Pos,
  type RCard,
  type TileView,
} from './spoilers';
import type { Since } from './schema';

/** View-model keys that hold fixed UI vocabulary or internal handles, never authored content. */
const NON_CONTENT_KEYS = new Set(['revealKey', 'ref', 'kind', 'type', 'relation', 'dir', 'label', 'until', 'from', 'locked']);

/** Lower-case, strip accents, turn every run of non-alphanumerics into one space. */
export function wordNormalize(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Does `needle` occur in `haystack` as a whole word or phrase (optionally pluralised)? Both normalised. */
/** Crude per-word singular, so "Loot Boxes" and "loot box" count as the same visible term. */
const singular = (n: string) => n.replace(/(?:es|s)(?= |$)/g, '');

export function phraseRe(needle: string): RegExp {
  return new RegExp(`(?:^| )${escapeRe(needle)}(?:e?s)?(?= |$)`);
}

export function containsPhrase(haystack: string, needle: string): boolean {
  return !!needle && !!haystack && phraseRe(needle).test(haystack);
}

const isFactView = (o: object) => 'kind' in o && ((o as { kind: unknown }).kind === 'shown' || (o as { kind: unknown }).kind === 'hidden');

/** All authored-content strings in a view model that are displayed. */
function contentLeaves(v: unknown, out: string[] = [], key = ''): string[] {
  if (v === null || v === undefined) return out;
  if (typeof v === 'string') out.push(v);
  else if (typeof v === 'number') {
    if (key === 'value') out.push(String(v));
  } else if (Array.isArray(v)) v.forEach((x) => contentLeaves(x, out, key));
  else if (typeof v === 'object') {
    const fact = isFactView(v);
    for (const [k, x] of Object.entries(v)) if (!NON_CONTENT_KEYS.has(k) && !(fact && k === 'id')) contentLeaves(x, out, k);
  }
  return out;
}

/** One normalised string per view, leaves separated so a phrase cannot span two of them. */
const joinLeaves = (leaves: string[]) => leaves.map(wordNormalize).filter(Boolean).join(' \u0000 ');

export function samplePositions(ds: Dataset): Pos[] {
  const set = new Map<string, Pos>();
  const add = (p: Pos) => {
    if (p.chapter < 0 || p.book < 1 || p.chapter > chaptersIn(ds.books, p.book)) return;
    set.set(`${p.book}:${p.chapter}`, p);
  };
  for (const b of ds.books) {
    [0, 1, Math.floor(b.chapters / 2), b.chapters - 1, b.chapters].forEach((c) => add({ book: b.number, chapter: c }));
  }
  const sinces: Since[] = [];
  for (const c of ds.cards) {
    if (c.firstSeen) sinces.push(c.firstSeen);
    for (const x of [...c.aliases, ...c.images, ...c.chips, ...c.facts, ...c.links]) if (x.since) sinces.push(x.since);
  }
  for (const s of sinces) {
    const ch = s.chapter ?? chaptersIn(ds.books, s.book);
    add({ book: s.book, chapter: ch - 1 });
    add({ book: s.book, chapter: ch });
  }
  return [...set.values()].sort((a, b) => a.book - b.book || a.chapter - b.chapter);
}

interface Hidden {
  card: RCard;
  what: string;
  text: string;
  /** Number chip values are only meaningful in their own chip slot, so they are not phrase-scanned. */
  numeric?: boolean;
}

/** Split a card's source strings into what a reader with `a` may and may not see. */
function parts(ds: Dataset, card: RCard, a: Access): { visible: string[]; hidden: Hidden[] } {
  const visible: string[] = [];
  const hidden: Hidden[] = [];
  const unlocked = isUnlocked(ds, card, a);
  const vis = (since: Since | undefined) => {
    if (!unlocked) return false;
    const eff = since ?? card.firstSeen;
    if (isSafe(ds.books, eff, a.pos)) return true;
    return a.revealed.has(cardKey(card.id)) && sinceLE(ds.books, eff, card.firstSeen);
  };
  const put = (ok: boolean, h: Hidden) => (ok ? visible.push(h.text) : hidden.push(h));
  put(unlocked, { card, what: 'name', text: card.name });
  put(unlocked, { card, what: 'tagline', text: card.tagline });
  if (card.say) put(unlocked, { card, what: 'say', text: card.say });
  for (const al of card.aliases) put(vis(al.since), { card, what: 'alias', text: al.text });
  for (const f of card.facts) {
    put(vis(f.since) || (unlocked && a.revealed.has(`fact:${card.id}/${f.id}`)), { card, what: `fact "${f.id}"`, text: f.text });
  }
  for (const c of card.chips) put(vis(c.since), { card, what: `chip ${c.kind}`, text: String(c.value), numeric: typeof c.value === 'number' });
  for (const i of card.images) put(vis(i.since), { card, what: 'image', text: i.src });
  return { visible, hidden };
}

export function leakCheck(
  ds: Dataset,
  positions: Pos[] = samplePositions(ds),
  /** Injectable for the validator self-test (to prove a leaky view is caught). */
  view: typeof viewCard = viewCard,
): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  const report = (pos: Pos, label: string, h: Hidden, where: string) => {
    const msg = `LEAK at Book ${pos.book}, Ch. ${pos.chapter}${label}: ${h.card.id} ${h.what} "${h.text}" is visible in ${where}`;
    if (!seen.has(msg)) {
      seen.add(msg);
      errors.push(msg);
    }
  };

  /**
   * `pos`/`revealed` is what the reader has done; `secretsAt` is the position whose hidden
   * strings must stay off screen. Revealing a not-yet-met card promises only "what was true at
   * its first appearance", so a reveal scenario is held to the secrets of that card's firstSeen.
   */
  const scenarios: { pos: Pos; revealed: Set<string>; secretsAt: Pos; label: string; searches: boolean }[] = [];
  for (const pos of positions) scenarios.push({ pos, revealed: new Set(), secretsAt: pos, label: '', searches: true });
  const start: Pos = { book: 1, chapter: 0 };
  for (const c of ds.cards) {
    if (!c.firstSeen) continue;
    const [book, chapter] = sinceTuple(ds.books, c.firstSeen);
    scenarios.push({ pos: start, revealed: new Set([cardKey(c.id)]), secretsAt: { book, chapter }, label: ` (after revealing ${c.id})`, searches: false });
  }

  for (const { pos, revealed, secretsAt, label, searches } of scenarios) {
    const a: Access = { pos, revealed };
    const sa: Access = { pos: secretsAt, revealed: new Set() };
    const views = ds.cards.map((c) => view(ds, c, a));
    const visibleNorm = new Set<string>();
    const hidden: Hidden[] = [];
    const visibleChips = new Map<string, Set<string>>(); // card id → "kind=value" allowed
    for (const c of ds.cards) {
      const p = parts(ds, c, sa);
      p.visible.forEach((t) => visibleNorm.add(singular(wordNormalize(t))));
      hidden.push(...p.hidden);
      const unlocked = isUnlocked(ds, c, a);
      const ok = new Set<string>();
      if (unlocked) {
        for (const chip of c.chips) {
          const eff = chip.since ?? c.firstSeen;
          if (isSafe(ds.books, eff, a.pos) || (a.revealed.has(cardKey(c.id)) && sinceLE(ds.books, eff, c.firstSeen))) ok.add(`${chip.kind}=${chip.value}`);
        }
      }
      visibleChips.set(c.id, ok);
    }
    // A hidden string that is also legitimately visible as a source string somewhere is not secret.
    const secrets = hidden
      .map((h) => ({ h, n: wordNormalize(h.text) }))
      .filter(({ h, n }) => n && !visibleNorm.has(singular(n)) && !h.numeric)
      .map(({ h, n }) => ({ h, re: phraseRe(n), chipOnly: h.what.startsWith('chip '), fileName: h.what === 'image' }));

    /** `owner` = the card whose page or tile this is (chip values are only checked there). */
    const scanView = (v: CardView | LockedCardView | TileView | TileView[], where: string, owner?: string) => {
      const leaves = contentLeaves(v);
      const text = joinLeaves(leaves);
      if (!text) return;
      for (const { h, re, chipOnly, fileName } of secrets) {
        if (chipOnly && h.card.id !== owner) continue;
        // File names are matched whole: "odette-1.webp" is not inside "after-hours-with-odette-1.webp".
        if (fileName ? leaves.includes(h.text) : re.test(text)) report(pos, label, h, where);
      }
    };

    // 1. Card pages (incl. link tiles)
    ds.cards.forEach((card, i) => {
      const v = views[i]!;
      scanView(v.locked ? v : { ...v, links: [] }, `card page "${card.id}"`, card.id);
      if (!v.locked) for (const l of v.links) scanView(l.tile, `a link tile on "${card.id}"`, l.tile.locked ? undefined : l.tile.id);
      if (v.locked) return;
      // Chip slots: every shown chip must come from a chip the reader may see (catches hidden numbers too).
      const ok = visibleChips.get(card.id)!;
      for (const chip of v.chips) {
        if (!ok.has(`${chip.kind}=${chip.value}`)) {
          report(pos, label, { card, what: `chip ${chip.kind}`, text: String(chip.value) }, `the chips on card page "${card.id}"`);
        }
      }
      for (const l of v.links) {
        if (l.tile.locked) continue;
        const t = ds.byId.get(l.tile.id)!;
        if (!isUnlocked(ds, t, a)) report(pos, label, { card: t, what: 'name', text: t.name }, `a link tile on "${card.id}"`);
      }
    });

    // 2. Every tile a list, the floors view or a search can show.
    const tiles = ds.cards.map((c) => tileView(ds, c, a));
    tiles.forEach((t, i) => scanView(t, `the tile for "${ds.cards[i]!.id}"`, ds.cards[i]!.id));

    // 3. Search: the index itself, and the hits for every name and alias.
    const idx = buildIndex(ds, a);
    for (const card of ds.cards) {
      const names = searchableNames(ds, card, a);
      const probe: Access = isUnlocked(ds, card, a) ? a : { pos, revealed: new Set([...revealed, cardKey(card.id)]) };
      // Only this card's own later aliases matter here, judged by the reader's real access.
      for (const h of parts(ds, card, probe).hidden) {
        if (h.what === 'alias' && names.includes(h.text)) report(pos, label, h, 'the search index');
      }
    }
    if (searches) {
      const hitTiles = new Map<string, TileView>();
      for (const card of ds.cards) {
        for (const q of [card.name, ...card.aliases.map((x) => x.text)]) {
          for (const hit of search(idx, q)) {
            const key = hit.tile.locked ? `L${hit.tile.ref}` : hit.tile.id;
            if (!hitTiles.has(key)) hitTiles.set(key, hit.tile);
            if (!hit.tile.locked && !isUnlocked(ds, ds.byId.get(hit.tile.id)!, a)) {
              const t = ds.byId.get(hit.tile.id)!;
              report(pos, label, { card: t, what: 'name', text: t.name }, `search results for "${q}"`);
            }
          }
        }
      }
      for (const t of hitTiles.values()) scanView(t, 'search results', t.locked ? undefined : t.id);
    }
  }
  return errors;
}
