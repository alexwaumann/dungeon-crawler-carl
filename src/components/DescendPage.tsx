/** The descent rail: one banner per dungeon floor, fogged past the reader's position. */
import type { ComponentChildren } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { Layers } from 'lucide-preact';
import { getData } from '../lib/data';
import { isUnlocked, tileView, viewCard, visibleChips, type Access, type RCard, type TileView } from '../lib/spoilers';
import { reveal, useReader } from '../lib/store';
import { cardHref } from '../lib/url';
import { Art, ChipRow, HoldReveal, TileGrid } from './ui';

const FLOORS = 18;
/** Key cards shown per floor before a "See all N" toggle. */
const KEYS_SHOWN = 6;

/** A floor's key cards, with a toggle instead of silently cutting the list. */
function FloorTiles({ tiles }: { tiles: TileView[] }) {
  const [all, setAll] = useState(false);
  if (!tiles.length) return null;
  const extra = tiles.length > KEYS_SHOWN;
  return (
    <>
      <TileGrid tiles={all || !extra ? tiles : tiles.slice(0, KEYS_SHOWN)} />
      {extra && (
        <button type="button" class="see-all" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : `See all ${tiles.length}`}
        </button>
      )}
    </>
  );
}

export default function DescendPage() {
  const ds = getData();
  const s = useReader();
  const access: Access = useMemo(() => ({ pos: s.pos, revealed: new Set(s.revealed) }), [s.pos, s.revealed]);

  // A floor card is a "place" card with a `floor` chip (its first, i.e. defining, value).
  const floorCard = new Map<number, RCard>();
  for (const c of ds.cards) {
    if (c.type !== 'place') continue;
    const f = c.chips.find((x) => x.kind === 'floor' && !x.since);
    if (f && !floorCard.has(Number(f.value))) floorCard.set(Number(f.value), c);
  }

  // Key cards: visible cards that currently sit on that floor (visible floor chip) or link "located-in" to it.
  const keyCards = (n: number, floor?: RCard) =>
    ds.cards
      .filter((c) => c !== floor && c.type !== 'place' && isUnlocked(ds, c, access))
      .filter((c) => {
        if (visibleChips(ds, c, access).some((x) => x.kind === 'floor' && Number(x.value) === n)) return true;
        if (!floor) return false;
        const v = viewCard(ds, c, access);
        return !v.locked && v.links.some((l) => l.relation === 'located-in' && !l.tile.locked && l.tile.id === floor.id);
      })
      .map((c) => tileView(ds, c, access));

  // Runs of floors with nothing on them yet fold into one quiet row ("Floors 7–18").
  const rows: ComponentChildren[] = [];
  let blank: number[] = [];
  const flushBlank = () => {
    if (!blank.length) return;
    const [a, b] = [blank[0]!, blank[blank.length - 1]!];
    rows.push(
      <li key={`u${a}`} class="floor is-uncharted">
        <div class="floor-num">{a === b ? a : '…'}</div>
        <div class="floor-main">
          <div class="floor-name">{a === b ? `Floor ${a}: no notes yet` : `Floors ${a}–${b}: no notes yet`}</div>
        </div>
      </li>,
    );
    blank = [];
  };

  for (let n = 1; n <= FLOORS; n++) {
    const card = floorCard.get(n);
    if (!card) {
      const keys = keyCards(n);
      if (!keys.length) {
        blank.push(n);
        continue;
      }
      flushBlank();
      rows.push(
        <li key={n} class="floor is-uncharted">
          <div class="floor-num">{n}</div>
          <div class="floor-main">
            <div class="floor-name">No floor notes yet</div>
            <FloorTiles tiles={keys} />
          </div>
        </li>,
      );
      continue;
    }
    flushBlank();
    rows.push(floorRow(n, card));
  }
  flushBlank();

  function floorRow(n: number, card: RCard) {
    if (!isUnlocked(ds, card, access)) {
      const t = tileView(ds, card, access);
      return (
        <li key={n} class="floor is-fogged">
          <div class="floor-num">{n}</div>
          <HoldReveal class="floor-main fog" label={`Floor ${n}: spoiler until ${t.locked ? t.until : ''}`} onReveal={() => t.locked && reveal(t.revealKey)}>
            <div class="floor-name">▓▓▓▓▓▓</div>
            <div class="floor-sub">Spoiler until {t.locked ? t.until : ''}. Hold to show.</div>
          </HoldReveal>
        </li>
      );
    }
    const v = viewCard(ds, card, access);
    if (v.locked) return null;
    const chips = v.chips.filter((c) => c.kind !== 'floor');
    const keys = keyCards(n, card);
    return (
      <li key={n} class="floor">
        <div class="floor-num">{n}</div>
        <div class="floor-main">
          <a class="floor-banner" href={cardHref(v.id)}>
            <div class="floor-art">
              <Art type="place" image={v.image} name={v.name} />
            </div>
            <div>
              <div class="floor-name">{v.name}</div>
              <div class="floor-sub">{v.tagline}</div>
            </div>
          </a>
          <ChipRow chips={chips} />
          <FloorTiles tiles={keys} />
        </div>
      </li>
    );
  }

  return (
    <div class="descend">
      <h1 class="page-h">
        <Layers size={26} aria-hidden={true} /> Floors
      </h1>
      <p class="page-sub">The dungeon goes down floor by floor. Tap a floor to read about it.</p>
      <ol class="rail">{rows}</ol>
    </div>
  );
}
