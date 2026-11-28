/**
 * npm run art   import the illustrator's portraits into the site.
 *
 * For every pipeline/art/<id>.png whose id is a card:
 *  - writes public/art/<id>-<n>.webp (square, web-sized), re-encoding only when the PNG is newer;
 *  - adds { "src": "<id>-<n>.webp" } as the card's FIRST image entry, unless the card already
 *    has that entry or already has a first-appearance image of its own.
 * Existing image entries (later variants with a `since`) are never removed or renumbered.
 * Safe to run again and again as more PNGs arrive.
 *
 * scripts/art-hold.json lists portraits to skip (`hold`) or to date later than the card's
 * firstSeen (`dated`), for images that show more than is safe when the card unlocks.
 *
 * Reports: PNGs with no matching card, held PNGs, and cards that still have no image.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { formatCard } from './card-format';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'pipeline/art');
const OUT_DIR = path.join(ROOT, 'public/art');
const CARDS_DIR = path.join(ROOT, 'src/content/cards');
const HOLD_FILE = path.join(ROOT, 'scripts/art-hold.json');
/** Output edge in px. Sources are 1024² squares with the subject centred and a margin. */
const SIZE = 800;
const QUALITY = 78;

interface Since {
  book: number;
  chapter?: number;
}
interface Img {
  src: string;
  since?: Since;
}
interface CardFile {
  path: string;
  card: { id: string; firstSeen?: Since; images?: Img[] } & Record<string, unknown>;
}

const sameSince = (a?: Since, b?: Since) => (a?.book ?? 0) === (b?.book ?? 0) && (a?.chapter ?? 0) === (b?.chapter ?? 0);

function loadCards(): Map<string, CardFile> {
  const out = new Map<string, CardFile>();
  for (const type of fs.readdirSync(CARDS_DIR)) {
    const dir = path.join(CARDS_DIR, type);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
      const p = path.join(dir, f);
      const card = JSON.parse(fs.readFileSync(p, 'utf8'));
      out.set(card.id, { path: p, card });
    }
  }
  return out;
}

function loadHold(): { hold: Record<string, string>; dated: Record<string, { since: Since; why: string }> } {
  if (!fs.existsSync(HOLD_FILE)) return { hold: {}, dated: {} };
  const j = JSON.parse(fs.readFileSync(HOLD_FILE, 'utf8'));
  return { hold: j.hold ?? {}, dated: j.dated ?? {} };
}

/** First free `<id>-<n>.webp` name, preferring -1. */
function fileNameFor(id: string, images: Img[]): string {
  const used = new Set(images.map((i) => i.src.replace(/\.[a-z]+$/, '')));
  for (let n = 1; ; n++) {
    const base = `${id}-${n}`;
    if (!used.has(base) && !fs.existsSync(path.join(OUT_DIR, `${base}.webp`))) return `${base}.webp`;
  }
}

async function encode(src: string, dest: string): Promise<boolean> {
  if (fs.existsSync(dest) && fs.statSync(dest).mtimeMs >= fs.statSync(src).mtimeMs) return false;
  await sharp(src).resize(SIZE, SIZE, { fit: 'cover', position: 'centre' }).webp({ quality: QUALITY, effort: 5 }).toFile(dest);
  return true;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const cards = loadCards();
  const { hold, dated } = loadHold();
  const pngs = fs.existsSync(SRC_DIR) ? fs.readdirSync(SRC_DIR).filter((f) => f.toLowerCase().endsWith('.png')).sort() : [];

  const noCard: string[] = [];
  const held: string[] = [];
  const added: string[] = [];
  const refreshed: string[] = [];
  let unchanged = 0;

  for (const file of pngs) {
    const id = file.slice(0, -4);
    const entry = cards.get(id);
    if (!entry) {
      noCard.push(id);
      continue;
    }
    if (hold[id]) {
      held.push(`${id}: ${hold[id]}`);
      continue;
    }
    const card = entry.card;
    const images: Img[] = card.images ?? [];
    const wantSince = dated[id]?.since;
    // The entry this script owns: the one whose since matches what we would write.
    let mine = images.find((i) => i.src.startsWith(`${id}-`) && sameSince(i.since, wantSince) && i.src.endsWith('.webp'));
    // A first-appearance image added by hand (no since, or since = firstSeen) means: leave the card alone.
    const handFirst = images.find((i) => i !== mine && (!i.since || sameSince(i.since, card.firstSeen)));
    if (!mine && handFirst && !wantSince) {
      unchanged++;
      continue;
    }
    const name = mine?.src ?? fileNameFor(id, images);
    const wrote = await encode(path.join(SRC_DIR, file), path.join(OUT_DIR, name));
    if (!mine) {
      mine = { src: name, ...(wantSince ? { since: wantSince } : {}) };
      card.images = [mine, ...images];
      fs.writeFileSync(entry.path, formatCard(card));
      added.push(wantSince ? `${id} (dated: ${dated[id]!.why})` : id);
    } else if (wrote) refreshed.push(id);
    else unchanged++;
  }

  const missing = [...cards.values()].filter((c) => !(c.card.images ?? []).length).map((c) => c.card.id).sort();

  const list = (title: string, xs: string[]) => {
    console.log(`\n${title} (${xs.length})`);
    for (const x of xs) console.log(`  - ${x}`);
  };
  console.log(`Art import: ${pngs.length} PNG(s) in pipeline/art, ${added.length} added, ${refreshed.length} re-encoded, ${unchanged} unchanged.`);
  if (added.length) list('Added to cards', added);
  if (refreshed.length) list('Re-encoded (source PNG changed)', refreshed);
  if (held.length) list('Held back (see scripts/art-hold.json)', held);
  if (noCard.length) list('PNGs with no matching card id', noCard);
  list('Cards with no image yet', missing);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
