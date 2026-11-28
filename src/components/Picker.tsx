/** "I have read through Book N, Chapter M" picker: numbered book tiles, then chapters. */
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
  const cur = initial.book === b.number ? initial.chapter : -1;
  return (
    <div class="picker">
      <button type="button" class="picker-back" onClick={() => setBook(null)}>
        <ChevronLeft size={16} aria-hidden={true} /> All books
      </button>
      <h2 class="picker-h">
        Book {b.number}: which chapter did you last finish?
      </h2>
      <p class="picker-sub">Things from the chapter you are in now stay hidden. Press and hold one to show it.</p>
      <div class="ch-grid">
        <button type="button" class={`ch-tile ch-zero ${cur === 0 ? 'is-current' : ''}`} onClick={() => onPick({ book: b.number, chapter: 0 })}>
          Not started
        </button>
        {chapters.map((c) => (
          <button
            key={c}
            type="button"
            class={`ch-tile ${c === cur ? 'is-current' : ''} ${c === b.chapters ? 'ch-last' : ''}`}
            aria-label={c === b.chapters ? `Chapter ${c}, finished the book` : `Chapter ${c}`}
            onClick={() => onPick({ book: b.number, chapter: c })}
          >
            {c === b.chapters ? `${c} + epilogue` : c}
          </button>
        ))}
      </div>
      <p class="picker-sub">Finished the last chapter but not the epilogue? Pick the chapter before it.</p>
    </div>
  );
}
