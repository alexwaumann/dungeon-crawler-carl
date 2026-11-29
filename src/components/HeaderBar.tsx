/** Header island: position pill, quick "next chapter", picker sheet and first-visit welcome. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { BookOpen, Check, X } from 'lucide-preact';
import { getData } from '../lib/data';
import '../lib/nav'; // records each page as it is left, for the Back bar on the next one
import { chaptersIn, nextPos, readingLabel, type Pos } from '../lib/spoilers';
import { setPos, useReader } from '../lib/store';
import { Picker } from './Picker';

/** The pill reads as her place in the book: "Book 1" over "Reading Ch 7" (the chapter after the last she finished). */
function pillLines(p: Pos, chapters: number): [string, string] {
  return [`Book ${p.book}`, p.chapter >= chapters ? 'Finished' : `Reading Ch ${p.chapter + 1}`];
}

/** The advance button names its target: "Done Ch 7", or "Done B2 Ch 1" at a book's end. */
function nextLabel(from: Pos, to: Pos): string {
  return to.book === from.book ? `Done Ch ${to.chapter}` : `Done B${to.book} Ch ${to.chapter}`;
}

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
  const [bookLine, chLine] = pillLines(s.pos, chaptersIn(ds.books, s.pos.book));

  return (
    <>
      <div class="pill" role="group" aria-label="Your place in the book">
        <button type="button" class="pill-pos" onClick={() => setOpen(true)} aria-label={`You are reading ${readingLabel(ds.books, s.pos)}. Change it`}>
          <BookOpen size={16} aria-hidden={true} class="pill-ico" />
          <span class="pill-lines">
            <span class="pill-book">{bookLine}</span>
            <span class="pill-ch">{chLine}</span>
          </span>
        </button>
        {next && (
          <button
            type="button"
            class="pill-next"
            onClick={() => setPos(next)}
            aria-label={`I finished ${next.book === s.pos.book ? `chapter ${next.chapter}` : `Book ${next.book}, chapter ${next.chapter}`}`}
          >
            <Check size={16} aria-hidden={true} class="pill-ico" />
            <span class="pill-next-txt">{nextLabel(s.pos, next)}</span>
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
                <h1 class="welcome-h">Where are you in the book?</h1>
                <p class="welcome-line">
                  This is a spoiler-free picture guide to Dungeon Crawler Carl. It only shows what you have already read. Pick the chapter you are
                  reading now.
                </p>
              </div>
            ) : (
              <button type="button" class="sheet-x" onClick={() => setOpen(false)} aria-label="Close">
                <X size={20} aria-hidden={true} />
              </button>
            )}
            {/* After the first visit, open straight on her book's chapters (with a way back to the books). */}
            <Picker books={ds.books} initial={s.pos} onPick={pick} startBook={firstVisit ? undefined : s.pos.book} title={firstVisit ? 'Which book are you on?' : undefined} />
          </div>
        )}
      </dialog>
    </>
  );
}
