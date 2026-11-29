/**
 * Toasts for advancing, revealing and hiding. Plain words say what happened; the
 * "achievement" title is decoration. Advance and reveal toasts carry an Undo button.
 * They sit at the bottom, above the tab bar, so they never cover the header or search box.
 */
import { useEffect, useState } from 'preact/hooks';
import { Trophy } from 'lucide-preact';
import { posLabel, type Pos } from '../lib/spoilers';
import { onEvent, setPos, unreveal, type StoreEvent } from '../lib/store';

const ADVANCE = ['Page Turner', 'Still Alive', 'Forward Momentum', 'Chapter Survivor', 'Deeper Down'];
const REVEAL = ['Couldn’t Wait', 'Peeked Behind the Curtain', 'Curiosity Killed the Cat', 'Spoiler Alert'];
const HIDE = ['Selective Amnesia'];

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]!;

/** Long enough to reach for Undo. */
const TOAST_MS = 6000;

interface Toast {
  id: number;
  title: string;
  line: string;
  undo?: { label: string; run: () => void };
}

function toastFor(e: StoreEvent, id: number): Toast {
  if (e.kind === 'advance') {
    const from: Pos = e.from;
    return { id, title: pick(ADVANCE), line: e.to.chapter === 0 ? `Now showing up to Book ${e.to.book}.` : `Now showing all of ${posLabel(e.to)} and before.`, undo: { label: `Undo, go back to ${posLabel(from)}`, run: () => setPos(from) } };
  }
  if (e.kind === 'reveal') {
    const key = e.key;
    return { id, title: pick(REVEAL), line: 'Shown. Tap Undo to hide it again.', undo: { label: 'Undo, hide it again', run: () => unreveal(key) } };
  }
  return { id, title: pick(HIDE), line: 'Everything you showed is hidden again.' };
}

export default function Toaster() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const drop = (id: number) => setToasts((ts) => ts.filter((x) => x.id !== id));
  useEffect(() => {
    let n = 0;
    return onEvent((e: StoreEvent) => {
      const t = toastFor(e, ++n);
      setToasts((ts) => [...ts.slice(-1), t]);
      setTimeout(() => drop(t.id), TOAST_MS);
    });
  }, []);
  return (
    <div class="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} class="toast">
          <Trophy size={20} class="toast-ico" aria-hidden={true} />
          <div class="toast-txt">
            <div class="toast-k">Achievement: {t.title}</div>
            <div class="toast-l">{t.line}</div>
          </div>
          {t.undo && (
            <button
              type="button"
              class="toast-undo"
              aria-label={t.undo.label}
              onClick={() => {
                t.undo!.run();
                drop(t.id);
              }}
            >
              Undo
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
