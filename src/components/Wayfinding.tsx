/** "Where am I, how do I get back": back bar, category strip, category grid. Fixed vocabulary plus counts of unlocked cards only. */
import { useEffect, useRef } from 'preact/hooks';
import { ChevronLeft, ChevronRight } from 'lucide-preact';
import { getData } from '../lib/data';
import { CARD_TYPES, type CardType } from '../lib/schema';
import { isUnlocked, type Access } from '../lib/spoilers';
import { cameFromSite } from '../lib/nav';
import { href, typeHref } from '../lib/url';
import { TYPE_META } from './meta';
import { TypeIcon } from './ui';

/** How many cards of each type the reader can open right now. Never totals, never future counts. */
export function unlockedCounts(access: Access): Map<CardType, number> {
  const ds = getData();
  const counts = new Map<CardType, number>();
  for (const c of ds.cards) if (isUnlocked(ds, c, access)) counts.set(c.type, (counts.get(c.type) ?? 0) + 1);
  return counts;
}

/**
 * Slim bar above card and category pages. `type` adds a link to that category: pass it only
 * for an unlocked card (a locked card's page shows nothing but the generic locked box).
 */
export function BackBar({ type }: { type?: CardType }) {
  const back = cameFromSite();
  return (
    <nav class="backbar" aria-label="Back">
      {back ? (
        <button type="button" class="backbar-back" onClick={() => history.back()}>
          <ChevronLeft size={18} aria-hidden={true} /> Back
        </button>
      ) : (
        <a class="backbar-back" href={href('/')}>
          <ChevronLeft size={18} aria-hidden={true} /> Home
        </a>
      )}
      {type && (
        <a class="backbar-type" href={typeHref(type)} style={{ '--c': TYPE_META[type].color }}>
          <TypeIcon type={type} size={15} /> <span>{TYPE_META[type].plural}</span> <ChevronRight size={16} aria-hidden={true} />
        </a>
      )}
    </nav>
  );
}

/** Sideways-scrolling row of all eight categories, so she can switch without going back. */
export function CategoryStrip({ active, access }: { active: CardType; access: Access }) {
  const counts = unlockedCounts(access);
  const strip = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = strip.current?.querySelector<HTMLElement>('.is-active');
    const s = strip.current;
    if (el && s) s.scrollLeft = el.offsetLeft - (s.clientWidth - el.offsetWidth) / 2;
  }, [active]);
  return (
    <nav class="cat-strip" ref={strip} aria-label="Categories">
      {CARD_TYPES.map((t) => {
        const m = TYPE_META[t];
        const n = counts.get(t) ?? 0;
        const inner = (
          <>
            <TypeIcon type={t} size={15} /> {m.plural}
          </>
        );
        if (t === active)
          return (
            <span key={t} class="cat-chip is-active" aria-current="page" style={{ '--c': m.color }}>
              {inner}
            </span>
          );
        return n ? (
          <a key={t} class="cat-chip" href={typeHref(t)} style={{ '--c': m.color }}>
            {inner}
          </a>
        ) : (
          <span key={t} class="cat-chip is-empty" style={{ '--c': m.color }} title="Nothing yet">
            {inner}
          </span>
        );
      })}
    </nav>
  );
}

/** The category tiles on Home and Browse: count of unlocked cards, or "Nothing yet" (not a link). */
export function CategoryGrid({ access, big = false }: { access: Access; big?: boolean }) {
  const counts = unlockedCounts(access);
  return (
    <div class={`type-grid ${big ? 'big' : ''}`}>
      {CARD_TYPES.map((t) => {
        const m = TYPE_META[t];
        const n = counts.get(t) ?? 0;
        const body = (
          <>
            <TypeIcon type={t} size={big ? 30 : 26} />
            <span class="type-tile-txt">
              <span class="type-tile-l">{m.plural}</span>
              {big && <span class="type-tile-sub">{m.sub}</span>}
              {!n && <span class="type-tile-none">Nothing yet</span>}
            </span>
            {n > 0 && (
              <span class="type-tile-n" aria-label={`${n} so far`}>
                {n}
              </span>
            )}
          </>
        );
        return n ? (
          <a key={t} class="type-tile" href={typeHref(t)} style={{ '--c': m.color }}>
            {body}
          </a>
        ) : (
          <div key={t} class="type-tile is-empty" style={{ '--c': m.color }}>
            {body}
          </div>
        );
      })}
    </div>
  );
}
