/** Home: one big search box, instant picture-card results. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Clock, Search, Sparkles, X } from 'lucide-preact';
import { getData } from '../lib/data';
import { CARD_TYPES } from '../lib/schema';
import { buildIndex, search } from '../lib/search';
import { cmpTuple, isMet, isUnlocked, sinceTuple, tileView, type Access, type TileView } from '../lib/spoilers';
import { useReader } from '../lib/store';
import { typeHref } from '../lib/url';
import { TYPE_META } from './meta';
import { TileGrid, TypeIcon } from './ui';

export default function SearchPage() {
  const ds = getData();
  const s = useReader();
  const access: Access = useMemo(() => ({ pos: s.pos, revealed: new Set(s.revealed) }), [s.pos, s.revealed]);
  const index = useMemo(() => buildIndex(ds, access), [ds, access]);
  const [q, setQ] = useState(() => (typeof location !== 'undefined' ? (new URLSearchParams(location.search).get('q') ?? '') : ''));
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    input.current?.focus();
  }, []);
  useEffect(() => {
    const u = new URL(location.href);
    if (q) u.searchParams.set('q', q);
    else u.searchParams.delete('q');
    history.replaceState(null, '', u);
  }, [q]);

  const hits = useMemo(() => search(index, q), [index, q]);
  const near = useMemo(() => (q && hits.length === 0 ? search(index, q, { loose: true }).filter((h) => !h.tile.locked) : []), [index, q, hits]);
  const open = hits.filter((h) => !h.tile.locked).map((h) => h.tile);
  const locked = hits.filter((h) => h.tile.locked).map((h) => h.tile);

  return (
    <div class="search-page">
      <form class="search-box" role="search" onSubmit={(e) => e.preventDefault()}>
        <Search size={22} class="search-ico" aria-hidden={true} />
        <input
          id="q"
          ref={input}
          type="search"
          inputMode="search"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellcheck={false}
          placeholder="Who or what?"
          aria-label="Search names"
          value={q}
          onInput={(e) => setQ((e.target as HTMLInputElement).value)}
        />
        {q ? (
          <button type="button" class="search-clear" aria-label="Clear" onClick={() => (setQ(''), input.current?.focus())}>
            <X size={18} aria-hidden={true} />
          </button>
        ) : (
          <kbd class="search-kbd" aria-hidden="true">
            /
          </kbd>
        )}
      </form>

      {q ? (
        <div aria-live="polite">
          {open.length > 0 && <TileGrid tiles={open} />}
          {locked.length > 0 && (
            <div class="hidden-matches">
              <TileGrid tiles={locked} muted />
            </div>
          )}
          {hits.length === 0 && (
            <div class="nores">
              <p class="nores-line">Nothing by that name in your part of the dungeon.</p>
              {near.length > 0 && (
                <>
                  <h2 class="sec-h">Closest</h2>
                  <TileGrid tiles={near.slice(0, 6).map((h) => h.tile)} />
                </>
              )}
            </div>
          )}
        </div>
      ) : (
        <Home access={access} recent={s.recent} />
      )}
    </div>
  );
}

function Home({ access, recent }: { access: Access; recent: string[] }) {
  const ds = getData();
  const recentTiles = recent
    .map((id) => ds.byId.get(id))
    .filter((c) => c && isUnlocked(ds, c, access))
    .slice(0, 6)
    .map((c) => tileView(ds, c!, access));
  const fresh: TileView[] = ds.cards
    .filter((c) => c.firstSeen && isMet(ds, c, access))
    .sort((a, b) => cmpTuple(sinceTuple(ds.books, b.firstSeen!), sinceTuple(ds.books, a.firstSeen!)))
    .slice(0, 6)
    .map((c) => tileView(ds, c, access));
  const counts = new Map<string, number>();
  ds.cards.forEach((c) => isUnlocked(ds, c, access) && counts.set(c.type, (counts.get(c.type) ?? 0) + 1));

  return (
    <>
      {recentTiles.length > 0 && (
        <section>
          <h2 class="sec-h">
            <Clock size={16} aria-hidden={true} /> Recently viewed
          </h2>
          <TileGrid tiles={recentTiles} />
        </section>
      )}
      <section>
        <h2 class="sec-h">
          <Sparkles size={16} aria-hidden={true} /> New at your position
        </h2>
        {fresh.length ? <TileGrid tiles={fresh} /> : <p class="muted">Nobody yet. Read a chapter, then tap +1.</p>}
      </section>
      <section>
        <h2 class="sec-h">Browse</h2>
        <div class="type-grid">
          {CARD_TYPES.map((t) => (
            <a key={t} class="type-tile" href={typeHref(t)} style={{ '--c': TYPE_META[t].color }}>
              <TypeIcon type={t} size={26} />
              <span class="type-tile-l">{TYPE_META[t].plural}</span>
              <span class="type-tile-n">{counts.get(t) ?? 0}</span>
            </a>
          ))}
        </div>
      </section>
    </>
  );
}
