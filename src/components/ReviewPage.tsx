/**
 * Maintainer-only (not in the nav): see any card as it would appear at each
 * position where something about it changes, to check spoiler tagging by eye.
 */
import { useMemo, useState } from 'preact/hooks';
import { getData } from '../lib/data';
import type { Since } from '../lib/schema';
import { chaptersIn, cmpTuple, lastPos, posLabel, sinceTuple, viewCard, type Pos, type RCard } from '../lib/spoilers';
import { CardBody, LockedCard } from './ui';

function checkpoints(ds: ReturnType<typeof getData>, card: RCard): Pos[] {
  const sinces: Since[] = [];
  if (card.firstSeen) sinces.push(card.firstSeen);
  for (const x of [...card.aliases, ...card.images, ...card.chips, ...card.facts, ...card.links]) if (x.since) sinces.push(x.since);
  for (const b of card.backlinks) if (b.since) sinces.push(b.since);
  const out = new Map<string, Pos>();
  const add = (p: Pos) => out.set(`${p.book}:${p.chapter}`, p);
  if (card.firstSeen) {
    const [b, c] = sinceTuple(ds.books, card.firstSeen);
    add(c > 0 ? { book: b, chapter: c - 1 } : { book: b, chapter: 0 });
  }
  for (const s of sinces) {
    const [b, c] = sinceTuple(ds.books, s);
    add({ book: b, chapter: Math.min(c, chaptersIn(ds.books, b)) });
  }
  add(lastPos(ds.books));
  return [...out.values()].sort((a, b) => cmpTuple([a.book, a.chapter], [b.book, b.chapter]));
}

export default function ReviewPage() {
  const ds = getData();
  const [id, setId] = useState(() => new URLSearchParams(location.search).get('card') ?? ds.cards[0]?.id ?? '');
  const card = ds.byId.get(id);
  const points = useMemo(() => (card ? checkpoints(ds, card) : []), [card]);
  return (
    <div class="review">
      <h1 class="page-h">Spoiler review</h1>
      <p class="muted">Each column is a fresh reader (nothing revealed) at that position. Maintainers only.</p>
      <label class="row">
        <span>Card</span>
        <select
          class="input"
          value={id}
          onChange={(e) => {
            const v = (e.target as HTMLSelectElement).value;
            setId(v);
            const u = new URL(location.href);
            u.searchParams.set('card', v);
            history.replaceState(null, '', u);
          }}
        >
          {ds.cards.map((c) => (
            <option key={c.id} value={c.id}>
              {c.type} · {c.name}
            </option>
          ))}
        </select>
      </label>
      {card && (
        <div class="review-cols">
          {points.map((p) => {
            const v = viewCard(ds, card, { pos: p, revealed: new Set() });
            return (
              <div key={`${p.book}:${p.chapter}`} class="review-col">
                <div class="review-pos">{posLabel(p)}</div>
                {v.locked ? <LockedCard type={v.type} from={v.from} until={v.until} revealKey={v.revealKey} interactive={false} /> : <CardBody view={v} interactive={false} compact />}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
