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
import { buildIndex, search, typedWhole } from './search';
import {
  cardKey,
  chaptersIn,
  introImage,
  isMet,
  isReadingNow,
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
const NON_CONTENT_KEYS = new Set(['revealKey', 'ref', 'kind', 'type', 'relation', 'dir', 'label', 'until', 'from', 'locked', 'intro']);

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
  // Revealing a card shows its introduction (name, how to say it, intro line, first picture) and nothing else.
  const met = isMet(ds, card, a);
  const vis = (since: Since | undefined) => met && isSafe(ds.books, since ?? card.firstSeen, a.pos);
  const put = (ok: boolean, h: Hidden) => (ok ? visible.push(h.text) : hidden.push(h));
  put(unlocked, { card, what: 'name', text: card.name });
  put(met, { card, what: 'tagline', text: card.tagline });
  if (card.say) put(unlocked, { card, what: 'say', text: card.say });
  if (card.intro) put(unlocked, { card, what: 'intro', text: card.intro });
  for (const al of card.aliases) put(vis(al.since), { card, what: 'alias', text: al.text });
  for (const f of card.facts) {
    put(vis(f.since) || (unlocked && a.revealed.has(`fact:${card.id}/${f.id}`)), { card, what: `fact "${f.id}"`, text: f.text });
  }
  for (const c of card.chips) put(vis(c.since), { card, what: `chip ${c.kind}`, text: String(c.value), numeric: typeof c.value === 'number' });
  const first = unlocked && !met ? introImage(ds, card) : undefined;
  for (const i of card.images) put(vis(i.since) || i.src === first, { card, what: 'image', text: i.src });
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
   * Plain scenarios: a reader at `pos` who has revealed nothing. Reveal scenarios: a reader in
   * the chapter where a card first appears (the chapter before is the last one she finished) who
   * has revealed that card. A reveal promises an introduction only, so everything else dated to
   * that chapter, on that card and on every other, must still stay off screen.
   */
  const scenarios: { pos: Pos; revealed: Set<string>; opened?: RCard; label: string; searches: boolean }[] = [];
  for (const pos of positions) scenarios.push({ pos, revealed: new Set(), label: '', searches: true });
  for (const c of ds.cards) {
    if (!c.firstSeen) continue;
    const [book, chapter] = sinceTuple(ds.books, c.firstSeen);
    scenarios.push({ pos: { book, chapter: chapter - 1 }, revealed: new Set([cardKey(c.id)]), opened: c, label: ` (after revealing ${c.id})`, searches: false });
  }


  type Secret = { h: Hidden; re: RegExp; chipOnly: boolean; fileName: boolean };
  /** What is hidden from a reader with access `a`, minus anything she can legitimately see somewhere. */
  const secretsFor = (a: Access): Secret[] => {
    const visibleNorm = new Set<string>();
    const hidden: Hidden[] = [];
    for (const c of ds.cards) {
      const p = parts(ds, c, a);
      p.visible.forEach((t) => visibleNorm.add(singular(wordNormalize(t))));
      hidden.push(...p.hidden);
    }
    return hidden
      .map((h) => ({ h, n: wordNormalize(h.text) }))
      .filter(({ h, n }) => n && !visibleNorm.has(singular(n)) && !h.numeric)
      .map(({ h, n }) => ({ h, re: phraseRe(n), chipOnly: h.what.startsWith('chip '), fileName: h.what === 'image' }));
  };
  /**
   * An intro line is written for the moment a name first comes up, part-way through a chapter, so
   * it may mention what that chapter has already shown by then. Order inside a chapter is not in
   * the data and cannot be checked here (CONTENT.md puts that on the writer). What can be checked:
   * the line holds nothing that is still hidden once its chapter is finished.
   */
  const laterSecrets = new Map<string, Secret[]>();
  const checkIntro = (card: RCard, pos: Pos, label: string, where: string) => {
    if (!card.intro || !card.firstSeen) return;
    const [book, chapter] = sinceTuple(ds.books, card.firstSeen);
    const key = `${book}:${chapter}`;
    if (!laterSecrets.has(key)) laterSecrets.set(key, secretsFor({ pos: { book, chapter }, revealed: new Set() }));
    const text = wordNormalize(card.intro);
    for (const { h, re, chipOnly } of laterSecrets.get(key)!) {
      if (chipOnly && h.card.id !== card.id) continue;
      if (re.test(text)) report(pos, label, h, `the intro line of "${card.id}" (${where})`);
    }
  };

  for (const { pos, revealed, opened, label, searches } of scenarios) {
    const a: Access = { pos, revealed };
    const views = ds.cards.map((c) => view(ds, c, a));
    const secrets = secretsFor(a);
    const visibleChips = new Map<string, Set<string>>(); // card id → "kind=value" allowed
    for (const c of ds.cards) {
      const ok = new Set<string>();
      if (isMet(ds, c, a)) {
        for (const chip of c.chips) if (isSafe(ds.books, chip.since ?? c.firstSeen, a.pos)) ok.add(`${chip.kind}=${chip.value}`);
      }
      visibleChips.set(c.id, ok);
    }
    if (opened) checkIntro(opened, pos, label, 'revealed');

    /** `owner` = the card whose page or tile this is (chip values are only checked there). */
    /**
     * `own` = a card the reader opened herself (revealed, or typed by name) when `v` is that card.
     * Its name, its id (the URL) and its first picture's file name are hers to see word for word,
     * so they are not searched for phrases. Its intro line is judged separately (`checkIntro`).
     */
    const scanView = (v: CardView | LockedCardView | TileView, where: string, owner?: string, own?: RCard) => {
      const leaves = contentLeaves(v);
      const mine = own && !v.locked && v.id === own.id ? [own.name, own.id, introImage(ds, own), own.intro] : [];
      const text = joinLeaves(leaves.filter((l) => !mine.includes(l)));
      if (!leaves.length) return;
      for (const { h, re, chipOnly, fileName } of secrets) {
        if (chipOnly && h.card.id !== owner) continue;
        if (mine.length && h.card.id === own!.id && (h.what === 'intro' || h.text === mine[2])) continue;
        // File names are matched whole: "odette-1.webp" is not inside "after-hours-with-odette-1.webp".
        if (fileName ? leaves.includes(h.text) : re.test(text)) report(pos, label, h, where);
      }
    };

    // 1. Card pages (incl. link tiles)
    ds.cards.forEach((card, i) => {
      const v = views[i]!;
      scanView(v.locked ? v : { ...v, links: [] }, `card page "${card.id}"`, card.id, opened);
      if (!v.locked) for (const l of v.links) scanView(l.tile, `a link tile on "${card.id}"`, l.tile.locked ? undefined : l.tile.id, opened);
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
    tiles.forEach((t, i) => scanView(t, `the tile for "${ds.cards[i]!.id}"`, ds.cards[i]!.id, opened));

    // 3. Search: the index itself, and the hits for every name and alias.
    const idx = buildIndex(ds, a);
    for (const card of ds.cards) {
      const names = searchableNames(ds, card, a);
      // A met card answers to the aliases the reader may see; any other card only to those it first appeared with.
      const met = isMet(ds, card, a);
      for (const al of card.aliases) {
        const eff = al.since ?? card.firstSeen;
        const ok = met ? isSafe(ds.books, eff, pos) : sinceLE(ds.books, eff, card.firstSeen);
        if (!ok && names.includes(al.text)) report(pos, label, { card, what: 'alias', text: al.text }, 'the search index');
      }
    }
    if (searches) {
      const hitTiles = new Map<string, TileView>();
      const typedTiles = new Map<string, TileView>();
      for (const card of ds.cards) {
        for (const q of [card.name, ...card.aliases.map((x) => x.text)]) {
          for (const hit of search(idx, q)) {
            if (!hit.tile.locked && !isUnlocked(ds, ds.byId.get(hit.tile.id)!, a)) {
              // The one way past a lock: she typed the whole name of a card from the chapter she is in.
              const t = ds.byId.get(hit.tile.id)!;
              const typed = isReadingNow(ds, t.firstSeen, pos) && typedWhole(searchableNames(ds, t, a), q);
              if (!typed || !hit.tile.intro) report(pos, label, { card: t, what: 'name', text: t.name }, `search results for "${q}"`);
              typedTiles.set(t.id, hit.tile);
              continue;
            }
            const key = hit.tile.locked ? `L${hit.tile.ref}` : hit.tile.id;
            if (!hitTiles.has(key)) hitTiles.set(key, hit.tile);
          }
        }
      }
      for (const t of hitTiles.values()) scanView(t, 'search results', t.locked ? undefined : t.id);
      // Held to the same promise as a reveal: an opened tile may show its own name, intro line and
      // first picture. The rest of its card, and every other card's secrets, may not appear in it.
      for (const [id, t] of typedTiles) {
        scanView(t, 'search results (a typed name)', id, ds.byId.get(id)!);
        checkIntro(ds.byId.get(id)!, pos, label, 'typed in search');
      }
    }
  }
  return errors;
}
