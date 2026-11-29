/**
 * "I am reading Book N, Chapter M" picker: numbered book tiles, then chapters.
 * The stored position is the last chapter she finished, so picking chapter M stores M - 1.
 */
import { useState } from 'preact/hooks';
import { ChevronLeft } from 'lucide-preact';
import type { Book } from '../lib/schema';
import type { Pos } from '../lib/spoilers';

export function Picker({
  books,
  initial,
  onPick,
  title = 'Where are you in the books?',
  startBook,
}: {
  books: Book[];
  initial: Pos;
  onPick: (p: Pos) => void;
  title?: string;
  /** Open on this book's chapter grid instead of the list of books. */
  startBook?: number;
}) {
  const [book, setBook] = useState<number | null>(startBook ?? null);
  const b = books.find((x) => x.number === book);
  if (!b) {
    return (
      <div class="picker">
        <h2 class="picker-h">{title}</h2>
        <p class="picker-sub">Tap the book you are reading now.</p>
        <div class="book-grid">
          {books.map((x) => (
            <button key={x.number} type="button" class={`book-tile ${x.number === initial.book ? 'is-current' : ''}`} onClick={() => setBook(x.number)}>
              <span class="book-num">{x.number}</span>
              <span class="book-title">{x.title}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }
  const chapters = Array.from({ length: b.chapters }, (_, i) => i + 1);
  // The chapter she is in: the one after the last she finished. -1 = not in this book, 0 = finished it.
  const cur = initial.book !== b.number ? -1 : initial.chapter >= b.chapters ? 0 : initial.chapter + 1;
  return (
    <div class="picker">
      <button type="button" class="picker-back" onClick={() => setBook(null)}>
        <ChevronLeft size={16} aria-hidden={true} /> All books
      </button>
      <h2 class="picker-h">
        Book {b.number}: which chapter are you reading?
      </h2>
      <p class="picker-sub">
        Everything before it is shown. In the chapter you are reading, type a name you have just met to see who or what it is. The rest of
        that chapter stays hidden until you finish it.
      </p>
      <div class="ch-grid">
        {chapters.map((c) => (
          <button
            key={c}
            type="button"
            class={`ch-tile ${c === cur ? 'is-current' : ''} ${cur === 0 || (cur > 0 && c < cur) ? 'is-done' : ''}`}
            aria-label={`Chapter ${c}`}
            aria-current={c === cur ? 'true' : undefined}
            onClick={() => onPick({ book: b.number, chapter: c - 1 })}
          >
            {c}
          </button>
        ))}
        <button type="button" class={`ch-tile ch-last ${cur === 0 ? 'is-current' : ''}`} onClick={() => onPick({ book: b.number, chapter: b.chapters })}>
          Finished the book
        </button>
      </div>
      <p class="picker-sub">Still in the epilogue? Pick the last chapter.</p>
    </div>
  );
}
