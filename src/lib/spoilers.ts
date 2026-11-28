/**
 * Spoiler logic. Pure functions only: the UI renders *exclusively* from the
 * view models returned here, and the validator's leak check runs the same
 * functions. If something is hidden, it is simply absent from the view model.
 */
import type { Book, Card, CardType, ChipKind, Relation, Since } from './schema';
import { RELATIONS } from './schema';

/** Reader position: "I have read through Book `book`, Chapter `chapter`". chapter 0 = not started that book. */
export interface Pos {
  book: number;
  chapter: number;
}

export interface Backlink {
  from: string;
  relation: Relation;
  since?: Since;
}

/** A card plus derived data, as used at runtime. */
export interface RCard extends Card {
  backlinks: Backlink[];
}

export interface Dataset {
  books: Book[];
  cards: RCard[];
  byId: Map<string, RCard>;
}

export interface Access {
  pos: Pos;
  /** Reveal keys: `card:<id>` or `fact:<cardId>/<factId>`. */
  revealed: ReadonlySet<string>;
}

export const DEFAULT_POS: Pos = { book: 1, chapter: 0 };

// ---------------------------------------------------------------- dataset

export function buildDataset(books: Book[], cards: Card[]): Dataset {
  const rcards: RCard[] = cards.map((c) => ({ ...c, backlinks: [] }));
  const byId = new Map(rcards.map((c) => [c.id, c]));
  for (const c of rcards) {
    for (const l of c.links) {
      const target = byId.get(l.to);
      if (target) target.backlinks.push({ from: c.id, relation: l.relation, ...(l.since ? { since: l.since } : {}) });
    }
  }
  return { books: [...books].sort((a, b) => a.number - b.number), cards: rcards, byId };
}

// ---------------------------------------------------------------- positions

export function chaptersIn(books: Book[], book: number): number {
  return books.find((b) => b.number === book)?.chapters ?? 999;
}

/** Comparable [book, chapter] for a since; a book-only since means "the book's last chapter". */
export function sinceTuple(books: Book[], s: Since): [number, number] {
  return [s.book, s.chapter ?? chaptersIn(books, s.book)];
}

export function cmpTuple(a: [number, number], b: [number, number]): number {
  return a[0] - b[0] || a[1] - b[1];
}

/** Is something tagged `since` safe for a reader at `pos`? `undefined` = never a spoiler. */
export function isSafe(books: Book[], since: Since | undefined, pos: Pos): boolean {
  if (!since) return true;
  return cmpTuple(sinceTuple(books, since), [pos.book, pos.chapter]) <= 0;
}

/** since a <= since b (undefined = the very beginning). */
export function sinceLE(books: Book[], a: Since | undefined, b: Since | undefined): boolean {
  if (!a) return true;
  if (!b) return false;
  return cmpTuple(sinceTuple(books, a), sinceTuple(books, b)) <= 0;
}

export function untilLabel(s: Since): string {
  return s.chapter ? `Book ${s.book}, Ch. ${s.chapter}` : `end of Book ${s.book}`;
}

export function posLabel(p: Pos): string {
  return p.chapter === 0 ? `Book ${p.book}, not started` : `Book ${p.book}, Ch. ${p.chapter}`;
}

export function posShort(p: Pos): string {
  return `B${p.book} · Ch ${p.chapter}`;
}

/** "Ch. 7" when `s` is in the reader's book, else the full label ("Book 2, Ch. 1", "the end of Book 1"). */
export function untilShort(s: string, pos: Pos): string {
  const m = /^Book (\d+), (Ch\. \d+)$/.exec(s);
  if (m && Number(m[1]) === pos.book) return m[2]!;
  return s.startsWith('end of') ? `the ${s}` : s;
}

export function nextPos(books: Book[], p: Pos): Pos | null {
  if (p.chapter < chaptersIn(books, p.book)) return { book: p.book, chapter: p.chapter + 1 };
  const next = books.find((b) => b.number === p.book + 1);
  return next ? { book: next.number, chapter: 1 } : null;
}

export function lastPos(books: Book[]): Pos {
  const b = books[books.length - 1]!;
  return { book: b.number, chapter: b.chapters };
}

// ---------------------------------------------------------------- access

export const cardKey = (id: string) => `card:${id}`;
export const factKey = (cardId: string, factId: string) => `fact:${cardId}/${factId}`;

/** Has the reader reached this card's first appearance? */
export function isMet(ds: Dataset, card: Card, a: Access): boolean {
  return isSafe(ds.books, card.firstSeen, a.pos);
}

/** Met, or deliberately revealed with press-and-hold. */
export function isUnlocked(ds: Dataset, card: Card, a: Access): boolean {
  return isMet(ds, card, a) || a.revealed.has(cardKey(card.id));
}

/**
 * Visibility of one tagged element inside a card. Untagged elements inherit
 * the card's firstSeen. A revealed (but not yet met) card shows only what was
 * true at its first appearance.
 */
export function elementVisible(ds: Dataset, card: Card, since: Since | undefined, a: Access): boolean {
  const eff = since ?? card.firstSeen;
  if (isSafe(ds.books, eff, a.pos)) return true;
  return a.revealed.has(cardKey(card.id)) && sinceLE(ds.books, eff, card.firstSeen);
}

// ---------------------------------------------------------------- view models

export interface ChipView {
  kind: ChipKind;
  value: string | number;
}

export type FactView =
  | { kind: 'shown'; id: string; text: string }
  | { kind: 'hidden'; id: string; until: string; revealKey: string };

export type TileView =
  | { locked: false; id: string; type: CardType; name: string; tagline: string; image?: string }
  /**
   * `ref` is an opaque index into dataset.cards; it never reaches the DOM.
   * `soon` = it unlocks at the very next chapter after the reader's position (no name, no new date).
   */
  | { locked: true; type: CardType; from: string; until: string; revealKey: string; ref: number; soon: boolean };

export interface LinkView {
  relation: Relation;
  dir: 'out' | 'in';
  label: string;
  tile: TileView;
}

export interface CardView {
  locked: false;
  id: string;
  type: CardType;
  name: string;
  say?: string;
  tagline: string;
  image?: string;
  aliases: string[];
  chips: ChipView[];
  facts: FactView[];
  links: LinkView[];
}

export interface LockedCardView {
  locked: true;
  type: CardType;
  from: string;
  until: string;
  revealKey: string;
  soon: boolean;
}

const PERSON_TYPES: CardType[] = ['crawler', 'npc'];

export function fromLabel(card: Card): string {
  const who = PERSON_TYPES.includes(card.type) ? 'Someone' : 'Something';
  return card.firstSeen ? `${who} from ${untilLabel(card.firstSeen).replace('end of ', '')}` : who;
}

/** Does this card first appear in the chapter right after the reader's position? */
export function isNextUp(ds: Dataset, card: Card, a: Access): boolean {
  const next = nextPos(ds.books, a.pos);
  if (!card.firstSeen || !next) return false;
  return cmpTuple(sinceTuple(ds.books, card.firstSeen), [next.book, next.chapter]) === 0;
}

/** Newest image the reader may see (later array entries win ties). */
export function pickImage(ds: Dataset, card: Card, a: Access): string | undefined {
  let best: { src: string; t: [number, number] } | undefined;
  for (const img of card.images) {
    if (!elementVisible(ds, card, img.since, a)) continue;
    const eff = img.since ?? card.firstSeen;
    const t: [number, number] = eff ? sinceTuple(ds.books, eff) : [0, 0];
    if (!best || cmpTuple(t, best.t) >= 0) best = { src: img.src, t };
  }
  return best?.src;
}

/** Visible chips; for each kind, the latest allowed value wins (several kinds may hold several distinct values at once only if they share the same since). */
export function visibleChips(ds: Dataset, card: Card, a: Access): ChipView[] {
  const latest = new Map<ChipKind, { t: [number, number]; values: (string | number)[] }>();
  for (const chip of card.chips) {
    if (!elementVisible(ds, card, chip.since, a)) continue;
    const eff = chip.since ?? card.firstSeen;
    const t: [number, number] = eff ? sinceTuple(ds.books, eff) : [0, 0];
    const cur = latest.get(chip.kind);
    if (!cur || cmpTuple(t, cur.t) > 0) latest.set(chip.kind, { t, values: [chip.value] });
    else if (cmpTuple(t, cur.t) === 0) cur.values.push(chip.value);
  }
  const out: ChipView[] = [];
  // keep the authored kind order
  const seen = new Set<ChipKind>();
  for (const chip of card.chips) {
    if (seen.has(chip.kind) || !latest.has(chip.kind)) continue;
    seen.add(chip.kind);
    for (const value of latest.get(chip.kind)!.values) out.push({ kind: chip.kind, value });
  }
  return out;
}

export function tileView(ds: Dataset, card: RCard, a: Access): TileView {
  if (!isUnlocked(ds, card, a)) {
    return {
      locked: true,
      type: card.type,
      from: fromLabel(card),
      until: card.firstSeen ? untilLabel(card.firstSeen) : '',
      revealKey: cardKey(card.id),
      ref: ds.cards.indexOf(card),
      soon: isNextUp(ds, card, a),
    };
  }
  const image = pickImage(ds, card, a);
  return { locked: false, id: card.id, type: card.type, name: card.name, tagline: card.tagline, ...(image ? { image } : {}) };
}

export function linkViews(ds: Dataset, card: RCard, a: Access): LinkView[] {
  const out: LinkView[] = [];
  const seen = new Set<string>();
  for (const l of card.links) {
    const target = ds.byId.get(l.to);
    if (!target || !elementVisible(ds, card, l.since, a)) continue;
    seen.add(`${l.relation}>${l.to}`);
    out.push({ relation: l.relation, dir: 'out', label: RELATIONS[l.relation].out, tile: tileView(ds, target, a) });
  }
  for (const b of card.backlinks) {
    const source = ds.byId.get(b.from);
    // A backlink is as old as the link itself (or its source card).
    if (!source || !elementVisible(ds, card, b.since ?? source.firstSeen, a)) continue;
    if (seen.has(`${b.relation}<${b.from}`)) continue;
    seen.add(`${b.relation}<${b.from}`);
    out.push({ relation: b.relation, dir: 'in', label: RELATIONS[b.relation].in, tile: tileView(ds, source, a) });
  }
  return out;
}

export function viewCard(ds: Dataset, card: RCard, a: Access): CardView | LockedCardView {
  if (!isUnlocked(ds, card, a)) {
    return { locked: true, type: card.type, from: fromLabel(card), until: untilLabel(card.firstSeen!), revealKey: cardKey(card.id), soon: isNextUp(ds, card, a) };
  }
  const facts: FactView[] = card.facts.map((f) => {
    const key = factKey(card.id, f.id);
    if (elementVisible(ds, card, f.since, a) || a.revealed.has(key)) return { kind: 'shown', id: f.id, text: f.text };
    return { kind: 'hidden', id: f.id, until: untilLabel((f.since ?? card.firstSeen)!), revealKey: key };
  });
  const image = pickImage(ds, card, a);
  return {
    locked: false,
    id: card.id,
    type: card.type,
    name: card.name,
    ...(card.say ? { say: card.say } : {}),
    tagline: card.tagline,
    ...(image ? { image } : {}),
    aliases: card.aliases.filter((al) => elementVisible(ds, card, al.since, a)).map((al) => al.text),
    chips: visibleChips(ds, card, a),
    facts,
    links: linkViews(ds, card, a),
  };
}

/** Names a card answers to for search purposes at this access level. */
export function searchableNames(ds: Dataset, card: Card, a: Access): string[] {
  // For a locked card, index what would be visible once it is revealed.
  const probe: Access = isUnlocked(ds, card, a) ? a : { pos: a.pos, revealed: new Set([...a.revealed, cardKey(card.id)]) };
  return [card.name, ...card.aliases.filter((al) => elementVisible(ds, card, al.since, probe)).map((al) => al.text)];
}
