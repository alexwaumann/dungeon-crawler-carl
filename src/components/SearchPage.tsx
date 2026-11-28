/** Home: one big search box, instant picture-card results. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Clock, Search, Sparkles, X } from 'lucide-preact';
import { getData } from '../lib/data';
import { buildIndex, search } from '../lib/search';
import { cmpTuple, isMet, isUnlocked, nextPos, sinceTuple, tileView, type Access, type TileView } from '../lib/spoilers';
import { useReader } from '../lib/store';
import { typeHref } from '../lib/url';
import { TYPE_META } from './meta';
import { TileGrid } from './ui';
import { CategoryGrid } from './Wayfinding';

/** Hidden matches shown before the rest fold into one "+N more hidden" row. */
const HIDDEN_SHOWN = 3;

export default function SearchPage() {
  const ds = getData();
  const s = useReader();
  const access: Access = useMemo(() => ({ pos: s.pos, revealed: new Set(s.revealed) }), [s.pos, s.revealed]);
  const index = useMemo(() => buildIndex(ds, access), [ds, access]);
  const [q, setQ] = useState(() => (typeof location !== 'undefined' ? (new URLSearchParams(location.search).get('q') ?? '') : ''));
  const input = useRef<HTMLInputElement>(null);
  const [moreHidden, setMoreHidden] = useState(false);

  // Only jump into the box with a real keyboard and mouse: on a phone it would pop the keyboard over the page.
  useEffect(() => {
    if (window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) input.current?.focus();
  }, []);
  useEffect(() => setMoreHidden(false), [q]);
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
  const partial = hits.length > 0 && hits.every((h) => h.partial);
  const shownLocked = moreHidden ? locked : locked.slice(0, HIDDEN_SHOWN);
  const foldedLocked = locked.length - shownLocked.length;

  return (
    <div class="search-page">
      <label class="search-intro" for="q">
        Look up anyone or anything from the book.
      </label>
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
          placeholder="A name, or a word like cat"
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
          {partial && <p class="search-note">Nothing matches all of those words. These match some of them.</p>}
          {open.length > 0 && <TileGrid tiles={open} />}
          {locked.length > 0 && (
            <div class="hidden-matches">
              <TileGrid tiles={shownLocked} muted />
              {foldedLocked > 0 && (
                <button type="button" class="more-hidden" onClick={() => setMoreHidden(true)}>
                  +{foldedLocked} more hidden
                </button>
              )}
            </div>
          )}
          {hits.length === 0 && (
            <div class="nores">
              <p class="nores-line">Nothing matches that yet.</p>
              <p class="nores-help">
                Try one word: part of a name, or what it is, like <em>cat</em>. Or look through{' '}
                <a href={typeHref('mob')}>{TYPE_META.mob.plural}</a>.
              </p>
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
  const next = nextPos(ds.books, access.pos);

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
        {fresh.length ? (
          <TileGrid tiles={fresh} />
        ) : (
          <p class="muted">Nothing yet. When you finish a chapter, tap “Done Ch {next?.chapter ?? ''}” at the top.</p>
        )}
      </section>
      <section>
        <h2 class="sec-h">Browse</h2>
        <CategoryGrid access={access} />
      </section>
    </>
  );
}
