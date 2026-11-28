/** The descent rail: one banner per dungeon floor, fogged past the reader's position. */
import { useMemo } from 'preact/hooks';
import { ArrowDown } from 'lucide-preact';
import { getData } from '../lib/data';
import { isUnlocked, tileView, viewCard, visibleChips, type Access, type RCard } from '../lib/spoilers';
import { reveal, useReader } from '../lib/store';
import { cardHref } from '../lib/url';
import { Art, ChipRow, HoldReveal, TileGrid } from './ui';

const FLOORS = 18;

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
      .slice(0, 6)
      .map((c) => tileView(ds, c, access));

  return (
    <div class="descend">
      <h1 class="page-h">
        <ArrowDown size={26} aria-hidden={true} /> The Descent
      </h1>
      <ol class="rail">
        {Array.from({ length: FLOORS }, (_, i) => i + 1).map((n) => {
          const card = floorCard.get(n);
          if (!card) {
            const keys = keyCards(n);
            return (
              <li key={n} class="floor is-uncharted">
                <div class="floor-num">{n}</div>
                <div class="floor-main">
                  <div class="floor-name">{keys.length ? 'No floor notes yet' : 'Uncharted'}</div>
                  {keys.length > 0 && <TileGrid tiles={keys} />}
                </div>
              </li>
            );
          }
          if (!isUnlocked(ds, card, access)) {
            const t = tileView(ds, card, access);
            return (
              <li key={n} class="floor is-fogged">
                <div class="floor-num">{n}</div>
                <HoldReveal class="floor-main fog" label={`Floor ${n}: spoiler until ${t.locked ? t.until : ''}`} onReveal={() => t.locked && reveal(t.revealKey)}>
                  <div class="floor-name">▓▓▓▓▓▓</div>
                  <div class="floor-sub">Spoiler until {t.locked ? t.until : ''} · hold</div>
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
                {keys.length > 0 && <TileGrid tiles={keys} />}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
