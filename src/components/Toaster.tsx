/** Snarky "New Achievement!" toasts for advancing and revealing. */
import { useEffect, useState } from 'preact/hooks';
import { Trophy } from 'lucide-preact';
import { posLabel } from '../lib/spoilers';
import { onEvent, type StoreEvent } from '../lib/store';

const ADVANCE = [
  ['Page Turner', 'Reward: more pages.'],
  ['Still Alive', 'The audience is mildly impressed.'],
  ['Forward Momentum', 'Your sponsors have noticed. Probably.'],
  ['Chapter Survivor', 'Loot box contents: knowledge.'],
  ['Deeper Down', 'The stairs only go one way.'],
];
const REVEAL = [
  ['Couldn’t Wait', 'Reward: one spoiler. No refunds.'],
  ['Peeked Behind the Curtain', 'The AI is disappointed in you.'],
  ['Curiosity Killed the Cat', 'Donut would like a word.'],
  ['Spoiler Alert', 'You were warned. Sort of.'],
];
const HIDE = [['Selective Amnesia', 'Everything is a mystery again.']];

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]!;

interface Toast {
  id: number;
  title: string;
  line: string;
  sub?: string;
}

export default function Toaster() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  useEffect(() => {
    let n = 0;
    return onEvent((e: StoreEvent) => {
      const [title, line] = e.kind === 'advance' ? pick(ADVANCE) : e.kind === 'reveal' ? pick(REVEAL) : pick(HIDE);
      const t: Toast = { id: ++n, title: title!, line: line!, ...(e.kind === 'advance' ? { sub: posLabel(e.to) } : {}) };
      setToasts((ts) => [...ts.slice(-1), t]);
      setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== t.id)), 3200);
    });
  }, []);
  return (
    <div class="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} class="toast">
          <Trophy size={22} class="toast-ico" aria-hidden={true} />
          <div>
            <div class="toast-k">New Achievement!</div>
            <div class="toast-t">{t.title}</div>
            <div class="toast-l">
              {t.line}
              {t.sub && <span class="toast-sub"> {t.sub}</span>}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
