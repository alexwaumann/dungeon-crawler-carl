/** Shared building blocks. Everything here renders from spoiler-safe view models only. */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Hand, Lock, Maximize2, Volume2 } from 'lucide-preact';
import { CHIP_KINDS, type CardType } from '../lib/schema';
import { untilShort, type CardView, type ChipView, type FactView, type LinkView, type TileView } from '../lib/spoilers';
import { getState, openTyped, reveal } from '../lib/store';
import { artSrc, cardHref, typeHref } from '../lib/url';
import { CHIP_ICON, RELATION_COLOR, TYPE_META } from './meta';

/** Long enough that a thumb resting on a tile while scrolling does not reveal it. */
export const HOLD_MS = 750;
/** A finger that moves further than this is scrolling, not holding. */
const MOVE_PX = 10;
export const HOLD_HINT = 'Press and hold to show it. It may be a spoiler.';

/**
 * After a completed hold the tile turns into a link under the finger; lifting the finger
 * must not also open it. Swallow the click that follows the release (if any).
 */
function swallowNextClick() {
  if (typeof document === 'undefined') return;
  const opts = { capture: true } as const;
  const onClick = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
    done();
  };
  const onUp = () => setTimeout(done, 450);
  const done = () => {
    document.removeEventListener('click', onClick, opts);
    document.removeEventListener('pointerup', onUp, opts);
    document.removeEventListener('pointercancel', onUp, opts);
  };
  document.addEventListener('click', onClick, opts);
  document.addEventListener('pointerup', onUp, opts);
  document.addEventListener('pointercancel', onUp, opts);
  setTimeout(done, 15000);
}

// ---------------------------------------------------------------- press-and-hold

/**
 * A button that only fires after being held for HOLD_MS, with visible progress.
 * It never receives the hidden text: only a label saying *when* it stops being a spoiler.
 */
export function HoldReveal(props: {
  label: string;
  onReveal: () => void;
  class?: string;
  style?: Record<string, string>;
  children: ComponentChildren;
  disabled?: boolean;
}) {
  const [holding, setHolding] = useState(false);
  const [hint, setHint] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const origin = useRef<{ x: number; y: number } | null>(null);
  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = undefined;
    origin.current = null;
    setHolding(false);
  };
  /** Let go too soon: say what to do instead of doing nothing. */
  const release = () => {
    const early = !!timer.current;
    cancel();
    if (!early || props.disabled) return;
    setHint(true);
    if (hintTimer.current) clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => setHint(false), 2800);
  };
  const start = () => {
    if (props.disabled || timer.current) return;
    setHolding(true);
    setHint(false);
    timer.current = setTimeout(() => {
      timer.current = undefined;
      origin.current = null;
      setHolding(false);
      try {
        navigator.vibrate?.(12);
      } catch {
        /* ignore */
      }
      swallowNextClick();
      props.onReveal();
    }, HOLD_MS);
  };
  useEffect(
    () => () => {
      cancel();
      if (hintTimer.current) clearTimeout(hintTimer.current);
    },
    [],
  );
  return (
    <button
      type="button"
      class={`hold ${holding ? 'is-holding' : ''} ${hint ? 'is-hinting' : ''} ${props.class ?? ''}`}
      style={{ '--hold-ms': `${HOLD_MS}ms`, ...(props.style ?? {}) }}
      aria-label={`${props.label}. Press and hold to show it.`}
      disabled={props.disabled}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        origin.current = { x: e.clientX, y: e.clientY };
        start();
      }}
      onPointerMove={(e) => {
        const o = origin.current;
        if (o && Math.hypot(e.clientX - o.x, e.clientY - o.y) > MOVE_PX) cancel();
      }}
      onPointerUp={release}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') release();
      }}
      onBlur={cancel}
    >
      <span class="hold-fill" aria-hidden="true" />
      {props.children}
      {hint && (
        <span class="hold-hint" aria-hidden="true">
          {HOLD_HINT}
        </span>
      )}
    </button>
  );
}

// ---------------------------------------------------------------- art

export function TypeIcon({ type, size = 18 }: { type: CardType; size?: number }) {
  const I = TYPE_META[type].icon;
  return <I size={size} strokeWidth={2.25} aria-hidden={true} />;
}

/** Fallback when a card has no portrait yet: type colour + icon on an inked hex. */
export function Emblem({ type, initial, locked }: { type: CardType; initial?: string; locked?: boolean }) {
  const I = locked ? Lock : TYPE_META[type].icon;
  return (
    <div class={`emblem ${locked ? 'is-locked' : ''}`} style={{ '--c': TYPE_META[type].color }} aria-hidden="true">
      <svg viewBox="0 0 100 125" preserveAspectRatio="xMidYMid slice" class="emblem-bg">
        <defs>
          <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <line x1="0" y1="0" x2="0" y2="6" stroke="currentColor" stroke-width="1.4" opacity="0.18" />
          </pattern>
        </defs>
        <rect width="100" height="125" fill="url(#hatch)" />
        <polygon points="50,22 84,42 84,82 50,102 16,82 16,42" class="emblem-hex" />
        <polygon points="50,30 77,46 77,78 50,94 23,78 23,46" class="emblem-hex2" />
      </svg>
      <div class="emblem-icon">
        <I size={44} strokeWidth={1.75} aria-hidden={true} />
      </div>
      {initial && !locked && <div class="emblem-initial">{initial}</div>}
    </div>
  );
}

export function Art({ type, image, name, locked }: { type: CardType; image?: string; name?: string; locked?: boolean }) {
  if (image && !locked) return <img class="art-img" src={artSrc(image)} alt={name ?? ''} loading="lazy" decoding="async" />;
  return <Emblem type={type} initial={name?.replace(/^(The|A|An)\s+/i, '').charAt(0)} locked={locked} />;
}

export function TypeBadge({ type, link = true }: { type: CardType; link?: boolean }) {
  const m = TYPE_META[type];
  const inner = (
    <>
      <TypeIcon type={type} size={14} /> {m.label}
    </>
  );
  return link ? (
    <a class="type-badge" href={typeHref(type)} style={{ '--c': m.color }}>
      {inner}
    </a>
  ) : (
    <span class="type-badge" style={{ '--c': m.color }}>
      {inner}
    </span>
  );
}

// ---------------------------------------------------------------- tiles

/** The badge on an introduction: a card from the chapter she is in, or one she showed ahead of her place. */
const INTRO_BADGE = { now: 'New this chapter', early: 'Shown early' } as const;

export function Tile({ tile, muted, size = 'md' }: { tile: TileView; muted?: boolean; size?: 'md' | 'sm' }) {
  const m = TYPE_META[tile.type];
  if (tile.locked) {
    // Keep "Book 1, Ch. 26" on one line (non-breaking spaces).
    const nb = (x: string) => x.replace(/ /g, '\u00a0');
    const soon = tile.soon ? `From ${nb(untilShort(tile.until, getState().pos))}, the chapter you are reading` : '';
    const tag = muted ? soon || `Spoiler until ${nb(tile.until)}` : tile.soon ? 'From the chapter you are reading.' : '';
    return (
      <HoldReveal
        class={`tile tile-${size} is-locked ${muted ? 'is-muted' : ''} ${tile.soon ? 'is-soon' : ''}`}
        style={{ '--c': m.color }}
        label={muted ? `A match is hidden until ${tile.until}${tile.soon ? ', the chapter you are reading' : ''}` : `${tile.from}${tile.soon ? ', the chapter you are reading' : ''}`}
        onReveal={() => reveal(tile.revealKey)}
      >
        <div class="tile-art">
          <Art type={tile.type} locked />
        </div>
        <div class="tile-body">
          <div class="tile-name">{muted ? 'Hidden match' : tile.from}</div>
          {tag && <div class="tile-tag">{tag}</div>}
          <div class="tile-hold">
            <Hand size={14} aria-hidden={true} /> Press and hold to show
          </div>
        </div>
        <span class="tile-type">
          <TypeIcon type={tile.type} size={14} />
        </span>
      </HoldReveal>
    );
  }
  // Opened by typing its name: following the tile records that, so the card page shows the same introduction.
  const key = tile.revealKey;
  return (
    <a class={`tile tile-${size} ${tile.intro ? 'is-intro' : ''}`} href={cardHref(tile.id)} style={{ '--c': m.color }} onClick={key ? () => openTyped(key) : undefined}>
      <div class="tile-art">
        <Art type={tile.type} image={tile.image} name={tile.name} />
      </div>
      <div class="tile-body">
        {tile.intro && <div class="tile-new">{INTRO_BADGE[tile.intro]}</div>}
        <div class="tile-name">{tile.name}</div>
        {tile.tagline && <div class="tile-tag">{tile.tagline}</div>}
      </div>
      <span class="tile-type" title={m.label}>
        <TypeIcon type={tile.type} size={14} />
      </span>
    </a>
  );
}

export function TileGrid({ tiles, muted }: { tiles: TileView[]; muted?: boolean }) {
  return (
    <div class="tile-grid">
      {tiles.map((t) => (
        <Tile key={t.locked ? `l${t.ref}` : t.id} tile={t} muted={muted && t.locked} />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- chips

export function Chip({ chip }: { chip: ChipView }) {
  const I = CHIP_ICON[chip.kind];
  const label = CHIP_KINDS[chip.kind].label;
  let value: ComponentChildren = chip.value;
  if (chip.kind === 'danger') {
    const n = Number(chip.value);
    value = (
      <span class="pips" aria-label={`${n} of 5`}>
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} class={`pip ${i <= n ? 'on' : ''}`} />
        ))}
      </span>
    );
  } else if (chip.kind === 'floor') value = `Floor ${chip.value}`;
  else if (chip.kind === 'level') value = `Lv ${chip.value}`;
  // Danger pips mean nothing without a word next to them (touch has no hover title).
  return (
    <span class={`chip chip-${chip.kind}`} title={label}>
      <I size={15} strokeWidth={2.25} aria-hidden={true} />
      {chip.kind === 'danger' ? <span class="chip-k">{label}</span> : <span class="sr-only">{label}: </span>}
      <span class="chip-v">{value}</span>
    </span>
  );
}

export function ChipRow({ chips }: { chips: ChipView[] }) {
  if (!chips.length) return null;
  return (
    <div class="chip-row">
      {chips.map((c, i) => (
        <Chip key={`${c.kind}${i}`} chip={c} />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- facts

export function FactList({ facts, interactive = true }: { facts: FactView[]; interactive?: boolean }) {
  if (!facts.length) return null;
  return (
    <section class="sysbox" aria-label="Facts">
      <div class="sysbox-head">
        <span class="sysbox-dot" /> SYSTEM MESSAGE
      </div>
      <ul class="facts">
        {facts.map((f) =>
          f.kind === 'shown' ? (
            <li key={f.id} class="fact">
              {f.text}
            </li>
          ) : (
            <li key={f.id} class="fact fact-hidden">
              <HoldReveal
                class={`redact ${f.now ? 'is-now' : ''}`}
                label={f.now ? 'From the chapter you are reading' : `Spoiler until ${f.until}`}
                disabled={!interactive}
                onReveal={() => reveal(f.revealKey)}
              >
                <Lock size={14} strokeWidth={2.5} aria-hidden={true} />
                <span class="redact-label">
                  {f.now ? (
                    'From this chapter'
                  ) : (
                    <>
                      Spoiler until <span class="nowrap">{f.until}</span>
                    </>
                  )}
                </span>
                {interactive && <span class="redact-hint">hold to show</span>}
              </HoldReveal>
            </li>
          ),
        )}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------- relationship graph

export function RadialGraph({ view }: { view: CardView }) {
  const links = view.links.slice(0, 8);
  if (!links.length) return null;
  const n = links.length;
  // 1–2 links: a compact horizontal strip. 3+: a ring.
  const ring = n > 2;
  const W = 340;
  const H = ring ? 330 : 150;
  const cx = W / 2;
  const cy = ring ? H / 2 : 58;
  const R = ring ? 112 : 120;
  const nodes = links.map((l, i) => {
    const a = ring ? -Math.PI / 2 + (2 * Math.PI * i) / n : n === 1 ? 0 : i === 0 ? Math.PI : 0;
    const x = cx + R * Math.cos(a);
    const y = cy + R * Math.sin(a);
    // Labels sit on the outer side of top-half nodes so edges never cross them.
    const above = ring && Math.sin(a) < -0.35;
    return { l, x, y, ly: above ? y - 44 : y + 40 };
  });
  const NR = 24;
  const edge = (x: number, y: number) => {
    const d = Math.hypot(x - cx, y - cy) || 1;
    return { x1: cx + ((x - cx) * 32) / d, y1: cy + ((y - cy) * 32) / d, x2: x - ((x - cx) * NR) / d, y2: y - ((y - cy) * NR) / d };
  };
  const short = (s: string) => (s.length > 13 ? `${s.slice(0, 12)}…` : s);
  return (
    <figure class="graph">
      <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Relationship map">
        {nodes.map(({ l, x, y }, i) => (
          <line key={`e${i}`} {...edge(x, y)} stroke={RELATION_COLOR[l.relation]} stroke-width="3" stroke-linecap="round" opacity="0.85" />
        ))}
        {nodes.map(({ l, x, y, ly }, i) => {
          const t = l.tile;
          const color = TYPE_META[t.type].color;
          const I = t.locked ? Lock : TYPE_META[t.type].icon;
          const body = (
            <>
              <circle cx={x} cy={y} r="24" class="gnode" style={{ '--c': color }} />
              <circle cx={x} cy={y} r="24" fill="none" stroke={RELATION_COLOR[l.relation]} stroke-width="2.5" />
              <svg x={x - 11} y={y - 11} width="22" height="22" viewBox="0 0 24 24" overflow="visible">
                <I size={22} strokeWidth={2} color={t.locked ? 'var(--muted)' : color} aria-hidden={true} />
              </svg>
              <text x={x} y={ly} class="glabel" text-anchor="middle">
                {t.locked ? '???' : short(t.name)}
              </text>
              <text x={x} y={ly + 12} class="grel" text-anchor="middle" fill={RELATION_COLOR[l.relation]}>
                {l.label}
              </text>
            </>
          );
          return t.locked ? (
            <g key={`n${i}`} class="gnode-wrap is-locked">
              {body}
            </g>
          ) : (
            <a key={`n${i}`} href={cardHref(t.id)} class="gnode-wrap">
              <title>{`${l.label}: ${t.name}`}</title>
              {body}
            </a>
          );
        })}
        <circle cx={cx} cy={cy} r="32" class="gcenter" style={{ '--c': TYPE_META[view.type].color }} />
        <svg x={cx - 14} y={cy - 14} width="28" height="28" viewBox="0 0 24 24" overflow="visible">
          {(() => {
            const I = TYPE_META[view.type].icon;
            return <I size={28} strokeWidth={2} color={TYPE_META[view.type].color} aria-hidden={true} />;
          })()}
        </svg>
      </svg>
      {view.links.length > 8 && <figcaption>Showing 8 of {view.links.length}. All links below.</figcaption>}
    </figure>
  );
}

export function LinkList({ links }: { links: LinkView[] }) {
  if (!links.length) return null;
  return (
    <ul class="link-list">
      {links.map((l, i) => (
        <li key={i} class="link-row">
          <span class="link-rel" style={{ '--rc': RELATION_COLOR[l.relation] }}>
            {l.label}
          </span>
          <Tile tile={l.tile} size="sm" />
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------- whole card

/** Track a media query (false during SSR). */
export function useMedia(query: string): boolean {
  const get = () => typeof window !== 'undefined' && !!window.matchMedia?.(query).matches;
  const [on, setOn] = useState(get);
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return;
    const f = () => setOn(mq.matches);
    f();
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, [query]);
  return on;
}

/** Full-screen picture. Only ever given the image the spoiler logic chose (view.image). Tap anywhere to close. */
function Lightbox({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog ref={ref} class="lightbox" aria-label={alt} onClose={onClose} onClick={() => ref.current?.close()}>
      <img src={artSrc(src)} alt={alt} />
      <span class="lightbox-x">Tap anywhere to close</span>
    </dialog>
  );
}

export function CardBody({ view, interactive = true, compact = false }: { view: CardView; interactive?: boolean; compact?: boolean }) {
  const m = TYPE_META[view.type];
  const [zoom, setZoom] = useState(false);
  const narrow = useMedia('(max-width: 599px)');
  const zoomable = interactive && !compact && !!view.image;
  return (
    <article class={`card ${compact ? 'is-compact' : ''}`} style={{ '--c': m.color }}>
      <header class="card-hero">
        <div class={`card-art ${view.image ? '' : 'is-emblem'}`}>
          {zoomable ? (
            <button type="button" class="art-zoom" onClick={() => setZoom(true)} aria-label={`Show a bigger picture of ${view.name}`}>
              <Art type={view.type} image={view.image} name={view.name} />
              <span class="art-zoom-ico" aria-hidden="true">
                <Maximize2 size={18} />
              </span>
            </button>
          ) : (
            <Art type={view.type} image={view.image} name={view.name} />
          )}
        </div>
        <div class="card-id">
          <TypeBadge type={view.type} link={interactive} />
          <h1 class="card-name">{view.name}</h1>
          {view.say && (
            <div class="say">
              <Volume2 size={15} aria-hidden={true} />
              <span class="sr-only">Say it: </span>
              {view.say}
            </div>
          )}
          {view.intro && <div class="intro-badge">{INTRO_BADGE[view.intro]}</div>}
          {view.tagline && <p class="tagline">{view.tagline}</p>}
          {view.intro && (
            <p class="intro-note">
              {view.intro === 'now' ? 'The rest opens when you finish this chapter.' : `The rest opens after ${view.until?.startsWith('end of') ? `the ${view.until}` : view.until}.`}
            </p>
          )}
          {view.aliases.length > 0 && (
            <div class="aliases">
              <span class="aka">aka</span>
              {view.aliases.map((a) => (
                <span key={a} class="alias">
                  {a}
                </span>
              ))}
            </div>
          )}
        </div>
      </header>
      <ChipRow chips={view.chips} />
      <FactList facts={view.facts} interactive={interactive} />
      {view.links.length > 0 && (
        <section class="links-sec" aria-label="Connections">
          <h2 class="sec-h">Connections</h2>
          {narrow && !compact ? (
            <>
              {/* On a phone the readable list comes first; the map is there if she wants it. */}
              <LinkList links={view.links} />
              <details class="graph-fold">
                <summary>Connection map</summary>
                <RadialGraph view={view} />
              </details>
            </>
          ) : (
            <>
              <RadialGraph view={view} />
              <LinkList links={view.links} />
            </>
          )}
        </section>
      )}
      {zoom && view.image && <Lightbox src={view.image} alt={view.name} onClose={() => setZoom(false)} />}
    </article>
  );
}

export function LockedCard({
  type,
  from,
  until,
  revealKey,
  soon = false,
  interactive = true,
}: {
  type: CardType;
  from: string;
  until: string;
  revealKey: string;
  soon?: boolean;
  interactive?: boolean;
}) {
  return (
    <div class="locked-card" style={{ '--c': TYPE_META[type].color }}>
      <HoldReveal class="locked-card-btn" label={`${from}${soon ? ', the chapter you are reading' : ''}`} disabled={!interactive} onReveal={() => reveal(revealKey)}>
        <div class="locked-art">
          <Emblem type={type} locked />
        </div>
        <div class="locked-from">{from}</div>
        <div class="locked-until">{soon ? 'From the chapter you are reading.' : `Spoiler until ${until}`}</div>
        {interactive && (
          <div class="locked-hint">
            <Hand size={14} aria-hidden={true} /> Press and hold to see who or what it is
          </div>
        )}
      </HoldReveal>
    </div>
  );
}
