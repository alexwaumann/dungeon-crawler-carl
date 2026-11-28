/** Browse one card type. Only cards the reader can see are listed. */
import { useMemo } from 'preact/hooks';
import { getData } from '../lib/data';
import type { CardType } from '../lib/schema';
import { isUnlocked, tileView, type Access } from '../lib/spoilers';
import { useReader } from '../lib/store';
import { TYPE_META } from './meta';
import { TileGrid, TypeIcon } from './ui';
import { BackBar, CategoryStrip } from './Wayfinding';

export default function TypePage({ type }: { type: CardType }) {
  const ds = getData();
  const s = useReader();
  const access: Access = useMemo(() => ({ pos: s.pos, revealed: new Set(s.revealed) }), [s.pos, s.revealed]);
  const tiles = ds.cards
    .filter((c) => c.type === type && isUnlocked(ds, c, access))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((c) => tileView(ds, c, access));
  const m = TYPE_META[type];
  return (
    <div style={{ '--c': m.color }}>
      <BackBar />
      <CategoryStrip active={type} access={access} />
      <h1 class="page-h type-h">
        <TypeIcon type={type} size={28} /> {m.plural}
      </h1>
      <p class="page-sub">{m.sub}</p>
      {tiles.length ? <TileGrid tiles={tiles} /> : <p class="muted">Nothing here yet. More appear as you read.</p>}
      {tiles.length > 0 && <p class="muted more-later">More appear as you read.</p>}
    </div>
  );
}
