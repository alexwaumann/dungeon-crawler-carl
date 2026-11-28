/**
 * Node-only: load and check every card. Used by `npm run validate` and by the
 * Vite plugin that feeds the site, so the site can never build from bad data.
 */
import fs from 'node:fs';
import path from 'node:path';
import { BooksSchema, CARD_TYPES, CardSchema, type Book, type Card, type Since } from './schema';
import { cmpTuple, sinceTuple, untilLabel } from './spoilers';

export interface LoadResult {
  books: Book[];
  booksProvisional: boolean;
  cards: Card[];
  errors: string[];
  files: string[];
}

export interface LoadOptions {
  root?: string;
  /** Override the cards directory (used by validator self-tests). */
  cardsDir?: string;
  artDir?: string;
  booksFile?: string;
}

const rel = (root: string, p: string) => path.relative(root, p) || p;

function listJson(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listJson(p));
    else out.push(p);
  }
  return out.sort();
}

export function loadContent(opts: LoadOptions = {}): LoadResult {
  const root = opts.root ?? process.cwd();
  const cardsDir = opts.cardsDir ?? path.join(root, 'src/content/cards');
  const artDir = opts.artDir ?? path.join(root, 'public/art');
  const booksFile = opts.booksFile ?? path.join(root, 'src/content/books.json');
  const errors: string[] = [];

  // ---- books
  let books: Book[] = [];
  let booksProvisional = true;
  try {
    const parsed = BooksSchema.safeParse(JSON.parse(fs.readFileSync(booksFile, 'utf8')));
    if (!parsed.success) {
      for (const i of parsed.error.issues) errors.push(`${rel(root, booksFile)}: ${i.path.join('.')}: ${i.message}`);
    } else {
      books = parsed.data.books;
      booksProvisional = parsed.data.provisional;
      const nums = books.map((b) => b.number);
      nums.forEach((n, i) => {
        if (n !== i + 1) errors.push(`${rel(root, booksFile)}: books must be numbered 1, 2, 3… in order (found ${n} at position ${i + 1})`);
      });
    }
  } catch (e) {
    errors.push(`${rel(root, booksFile)}: cannot read (${(e as Error).message})`);
  }

  // ---- cards
  const files = listJson(cardsDir);
  const cards: Card[] = [];
  const fileOf = new Map<string, string>();
  for (const file of files) {
    const where = rel(root, file);
    if (!file.endsWith('.json')) {
      errors.push(`${where}: only .json files belong in the cards folder`);
      continue;
    }
    const dirType = path.basename(path.dirname(file));
    const idFromFile = path.basename(file, '.json');
    let raw: unknown;
    try {
      raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (e) {
      errors.push(`${where}: not valid JSON (${(e as Error).message})`);
      continue;
    }
    const parsed = CardSchema.safeParse(raw);
    if (!parsed.success) {
      for (const i of parsed.error.issues) errors.push(`${where}: ${i.path.join('.') || '(card)'}: ${i.message}`);
      continue;
    }
    const card = parsed.data;
    if (!(CARD_TYPES as readonly string[]).includes(dirType)) {
      errors.push(`${where}: folder "${dirType}" is not a card type (use one of: ${CARD_TYPES.join(', ')})`);
    } else if (card.type !== dirType) {
      errors.push(`${where}: type is "${card.type}" but the file is in the "${dirType}" folder`);
    }
    if (card.id !== idFromFile) errors.push(`${where}: id "${card.id}" must match the file name "${idFromFile}.json"`);
    if (fileOf.has(card.id)) {
      errors.push(`${where}: duplicate id "${card.id}" (also used by ${fileOf.get(card.id)})`);
      continue;
    }
    fileOf.set(card.id, where);
    cards.push(card);
  }

  // ---- cross-card checks
  const ids = new Set(cards.map((c) => c.id));
  const bookOk = (where: string, s: Since | undefined) => {
    if (!s || books.length === 0) return true;
    const b = books.find((x) => x.number === s.book);
    if (!b) {
      errors.push(`${where}: book ${s.book} is not in books.json`);
      return false;
    }
    if (s.chapter !== undefined && s.chapter > b.chapters) {
      errors.push(`${where}: Book ${s.book} only has ${b.chapters} chapters (got chapter ${s.chapter})`);
      return false;
    }
    return true;
  };

  for (const card of cards) {
    const where = fileOf.get(card.id)!;
    const fs0 = card.firstSeen;
    bookOk(`${where}: firstSeen`, fs0);
    const notBeforeFirstSeen = (label: string, s: Since | undefined) => {
      if (!bookOk(`${where}: ${label}.since`, s)) return;
      if (!s || !fs0 || books.length === 0) return;
      if (cmpTuple(sinceTuple(books, s), sinceTuple(books, fs0)) < 0) {
        errors.push(
          `${where}: ${label}.since (${untilLabel(s)}) is earlier than the card's firstSeen (${untilLabel(fs0)}); it would leak before the card itself`,
        );
      }
    };

    card.aliases.forEach((a, i) => notBeforeFirstSeen(`aliases[${i}] "${a.text}"`, a.since));
    card.images.forEach((img, i) => {
      notBeforeFirstSeen(`images[${i}]`, img.since);
      if (!img.src.startsWith(`${card.id}-`)) {
        errors.push(`${where}: images[${i}].src "${img.src}" must start with the card id ("${card.id}-1.webp", "${card.id}-2.webp", …)`);
      }
      if (!fs.existsSync(path.join(artDir, img.src))) {
        errors.push(`${where}: images[${i}]: file public/art/${img.src} does not exist`);
      }
    });
    card.chips.forEach((c, i) => notBeforeFirstSeen(`chips[${i}] (${c.kind})`, c.since));
    card.facts.forEach((f, i) => notBeforeFirstSeen(`facts[${i}] "${f.id}"`, f.since));
    card.links.forEach((l, i) => {
      notBeforeFirstSeen(`links[${i}] (${l.relation} → ${l.to})`, l.since);
      if (!ids.has(l.to)) errors.push(`${where}: links[${i}] points to "${l.to}", but no card has that id`);
      if (l.to === card.id) errors.push(`${where}: links[${i}] points to the card itself`);
    });

    const dup = <T>(label: string, items: T[], key: (t: T) => string) => {
      const seen = new Set<string>();
      for (const it of items) {
        const k = key(it);
        if (seen.has(k)) errors.push(`${where}: duplicate ${label} ${k}`);
        seen.add(k);
      }
    };
    dup('fact id', card.facts, (f) => `"${f.id}"`);
    dup('alias', card.aliases, (a) => `"${a.text.toLowerCase()}"`);
    dup('image', card.images, (i) => `"${i.src}"`);
    dup('chip', card.chips, (c) => `${c.kind}=${c.value}@${c.since ? untilLabel(c.since) : 'firstSeen'}`);
    dup('link', card.links, (l) => `${l.relation} → ${l.to}`);
  }

  // A link written in both directions is noise: backlinks are automatic.
  for (const card of cards) {
    for (const l of card.links) {
      const other = cards.find((c) => c.id === l.to);
      if (other?.links.some((x) => x.to === card.id && x.relation === l.relation)) {
        if (card.id < other.id) {
          errors.push(
            `${fileOf.get(card.id)}: "${l.relation}" link to "${other.id}" is also written on ${other.id}; keep only one side (backlinks are automatic)`,
          );
        }
      }
    }
  }

  return { books, booksProvisional, cards, errors, files };
}
