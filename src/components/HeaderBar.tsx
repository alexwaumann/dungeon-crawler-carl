/** Header island: position pill, quick "next chapter", picker sheet and first-visit welcome. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { BookOpen, ChevronsRight, X } from 'lucide-preact';
import { getData } from '../lib/data';
import { nextPos, posShort, type Pos } from '../lib/spoilers';
import { setPos, useReader } from '../lib/store';
import { Picker } from './Picker';

export default function HeaderBar() {
  const ds = getData();
  const s = useReader();
  const [open, setOpen] = useState(false);
  const dlg = useRef<HTMLDialogElement>(null);
  const firstVisit = !s.chosen;

  useEffect(() => {
    if (firstVisit) setOpen(true);
  }, [firstVisit]);

  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  // "/" jumps to search from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      const input = document.getElementById('q') as HTMLInputElement | null;
      e.preventDefault();
      if (input) input.focus();
      else window.location.href = document.querySelector<HTMLAnchorElement>('a.brand')?.href ?? '/';
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const next = nextPos(ds.books, s.pos);
  const pick = (p: Pos) => {
    setPos(p);
    setOpen(false);
  };

  return (
    <>
      <div class="pill" role="group" aria-label="Your reading position">
        <button type="button" class="pill-pos" onClick={() => setOpen(true)} aria-label={`Read through ${posShort(s.pos)}. Change position`}>
          <BookOpen size={16} aria-hidden={true} />
          <span>{posShort(s.pos)}</span>
        </button>
        {next && (
          <button type="button" class="pill-next" onClick={() => setPos(next)} aria-label="I finished the next chapter" title="Next chapter">
            <ChevronsRight size={18} aria-hidden={true} />
            <span class="pill-next-txt">+1</span>
          </button>
        )}
      </div>
      <dialog
        ref={dlg}
        class={`sheet ${firstVisit ? 'is-welcome' : ''}`}
        onCancel={(e) => {
          if (firstVisit) e.preventDefault();
          else setOpen(false);
        }}
        onClose={() => setOpen(false)}
      >
        {open && (
          <div class="sheet-inner">
            {firstVisit ? (
              <div class="welcome">
                <div class="sysbox-head">
                  <span class="sysbox-dot" /> NEW CRAWLER DETECTED
                </div>
                <p class="welcome-line">Set your spot. Everything after it stays hidden.</p>
              </div>
            ) : (
              <button type="button" class="sheet-x" onClick={() => setOpen(false)} aria-label="Close">
                <X size={20} aria-hidden={true} />
              </button>
            )}
            <Picker books={ds.books} initial={s.pos} onPick={pick} />
          </div>
        )}
      </dialog>
    </>
  );
}
