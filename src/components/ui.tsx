/** Shared building blocks. Everything here renders from spoiler-safe view models only. */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Lock, Volume2 } from 'lucide-preact';
import { CHIP_KINDS, type CardType } from '../lib/schema';
import type { CardView, ChipView, FactView, LinkView, TileView } from '../lib/spoilers';
import { reveal } from '../lib/store';
import { artSrc, cardHref, typeHref } from '../lib/url';
import { CHIP_ICON, RELATION_COLOR, TYPE_META } from './meta';

export const HOLD_MS = 550;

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
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = undefined;
    setHolding(false);
  };
  const start = () => {
    if (props.disabled || timer.current) return;
    setHolding(true);
    timer.current = setTimeout(() => {
      timer.current = undefined;
      setHolding(false);
      try {
        navigator.vibrate?.(12);
      } catch {
        /* ignore */
      }
      props.onReveal();
    }, HOLD_MS);
  };
  useEffect(() => cancel, []);
  return (
    <button
      type="button"
      class={`hold ${holding ? 'is-holding' : ''} ${props.class ?? ''}`}
      style={{ '--hold-ms': `${HOLD_MS}ms`, ...(props.style ?? {}) }}
      aria-label={`${props.label}. Press and hold to reveal.`}
      disabled={props.disabled}
      onPointerDown={(e) => {
        if (e.button === 0) start();
      }}
      onPointerUp={cancel}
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
        if (e.key === ' ' || e.key === 'Enter') cancel();
      }}
      onBlur={cancel}
    >
      <span class="hold-fill" aria-hidden="true" />
      {props.children}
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

export function Tile({ tile, muted, size = 'md' }: { tile: TileView; muted?: boolean; size?: 'md' | 'sm' }) {
  const m = TYPE_META[tile.type];
  if (tile.locked) {
    return (
      <HoldReveal
        class={`tile tile-${size} is-locked ${muted ? 'is-muted' : ''}`}
        style={{ '--c': m.color }}
        label={muted ? `A match is hidden until ${tile.until}` : tile.from}
        onReveal={() => reveal(tile.revealKey)}
      >
        <div class="tile-art">
          <Art type={tile.type} locked />
        </div>
        <div class="tile-body">
          <div class="tile-name">{muted ? 'Hidden match' : tile.from}</div>
          <div class="tile-tag">{muted ? `Spoiler until ${tile.until}` : 'Hold to reveal'}</div>
        </div>
        <span class="tile-type">
          <TypeIcon type={tile.type} size={14} />
        </span>
      </HoldReveal>
    );
  }
  return (
    <a class={`tile tile-${size}`} href={cardHref(tile.id)} style={{ '--c': m.color }}>
      <div class="tile-art">
        <Art type={tile.type} image={tile.image} name={tile.name} />
      </div>
      <div class="tile-body">
        <div class="tile-name">{tile.name}</div>
        <div class="tile-tag">{tile.tagline}</div>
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
  return (
    <span class={`chip chip-${chip.kind}`} title={label}>
      <I size={15} strokeWidth={2.25} aria-hidden={true} />
      <span class="sr-only">{label}: </span>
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
              <HoldReveal class="redact" label={`Spoiler until ${f.until}`} disabled={!interactive} onReveal={() => reveal(f.revealKey)}>
                <Lock size={14} strokeWidth={2.5} aria-hidden={true} />
                <span class="redact-label">Spoiler until {f.until}</span>
                {interactive && <span class="redact-hint">hold</span>}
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

export function CardBody({ view, interactive = true, compact = false }: { view: CardView; interactive?: boolean; compact?: boolean }) {
  const m = TYPE_META[view.type];
  return (
    <article class={`card ${compact ? 'is-compact' : ''}`} style={{ '--c': m.color }}>
      <header class="card-hero">
        <div class="card-art">
          <Art type={view.type} image={view.image} name={view.name} />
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
          <p class="tagline">{view.tagline}</p>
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
          <RadialGraph view={view} />
          <LinkList links={view.links} />
        </section>
      )}
    </article>
  );
}

export function LockedCard({ type, from, until, revealKey, interactive = true }: { type: CardType; from: string; until: string; revealKey: string; interactive?: boolean }) {
  return (
    <div class="locked-card" style={{ '--c': TYPE_META[type].color }}>
      <HoldReveal class="locked-card-btn" label={from} disabled={!interactive} onReveal={() => reveal(revealKey)}>
        <div class="locked-art">
          <Emblem type={type} locked />
        </div>
        <div class="locked-from">{from}</div>
        <div class="locked-until">Spoiler until {until}</div>
        {interactive && <div class="locked-hint">Press and hold to reveal</div>}
      </HoldReveal>
    </div>
  );
}
