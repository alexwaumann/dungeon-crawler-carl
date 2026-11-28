/** One card, rendered for the reader's position. */
import { useEffect, useMemo } from 'preact/hooks';
import { ExternalLink } from 'lucide-preact';
import { getData } from '../lib/data';
import { viewCard, type Access } from '../lib/spoilers';
import { pushRecent, useReader } from '../lib/store';
import { CardBody, LockedCard } from './ui';
import { BackBar } from './Wayfinding';

export default function CardPage({ id }: { id: string }) {
  const ds = getData();
  const s = useReader();
  const card = ds.byId.get(id);
  const access: Access = useMemo(() => ({ pos: s.pos, revealed: new Set(s.revealed) }), [s.pos, s.revealed]);
  const view = card ? viewCard(ds, card, access) : null;
  const unlocked = !!view && !view.locked;

  useEffect(() => {
    if (view && !view.locked) {
      document.title = `${view.name} · Crawl Companion`;
      pushRecent(view.id);
    } else document.title = 'Hidden card · Crawl Companion';
  }, [unlocked, view && !view.locked ? view.name : '']);

  if (!card || !view) return <p class="muted">No such card.</p>;
  if (view.locked)
    return (
      <>
        {/* Locked: Back only. The category link would add nothing safe that the locked box does not already show. */}
        <BackBar />
        <LockedCard type={view.type} from={view.from} until={view.until} revealKey={view.revealKey} soon={view.soon} />
      </>
    );
  return (
    <>
      <BackBar type={view.type} />
      <CardBody view={view} />
      {card.sources.length > 0 && (
        <details class="credits">
          <summary>Credits</summary>
          <p class="muted">Facts adapted from these pages (CC BY-SA). Warning: they contain spoilers.</p>
          <ul>
            {card.sources.map((u) => (
              <li key={u}>
                <a href={u} rel="noopener noreferrer nofollow" target="_blank">
                  {new URL(u).hostname} <ExternalLink size={12} aria-hidden={true} />
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
