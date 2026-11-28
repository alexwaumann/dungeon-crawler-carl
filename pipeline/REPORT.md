# Research report: Dungeon Crawler Carl companion pipeline

Generated 2026-11-27. Everything is in `pipeline/`. Nothing outside it was touched, and nothing was committed.

## What's here

| File | What it is |
|---|---|
| `cache/` | 397 fan-wiki pages as raw wikitext, `cache/index.json` (title → file, URL, revision id), `cache/README.md` |
| `cache/external/` | chapter-summaries.com pages for all 8 books (raw HTML, with parsed JSON in `parsed/`), and its About page |
| `books.json` | 8 published books: titles, chapter counts, prologue/epilogue/interlude/part structure in reading order, dates, sources, and notes for the chapter picker |
| `roster.json` | 115 cards: 100 entities and 15 decoders |
| `chapters-book-1.md` | Book 1, chapter by chapter: 141 paraphrased lines, each tagged with its source, plus the cards first seen in each chapter |
| `chapters-book-2.md` | Book 2, chapter by chapter: 57 lines |
| `tools/` | The scripts that produced all of the above (fetch, parse, positions, build). Prose lives in `tools/roster_text.py`, `tools/chapters_b1.py` and `tools/chapters_b2.py`. Rebuild from `pipeline/` with `python3 -I tools/positions.py tools/positions.out.json && python3 -I tools/build_roster.py && python3 -I tools/build_books.py && python3 -I tools/build_chapters.py` |

## Coverage numbers

- **Entity cards (100): all 100 have a chapter.** None is book-only.
  - **74 high**: two independent sources agree on the exact chapter (the wiki and chapter-summaries.com, see below).
  - **23 medium**: the sources disagree, so we used the **later** of the two first mentions. Both sources place the subject at or before that chapter. The true first mention may be a little earlier, but it is never later.
  - **3 wiki-only** (Florin, Prepotente, Miriam Dom, all Book 2 ch14): only the wiki states the chapter, with two wiki fields agreeing. chapter-summaries.com describes all three at that point but doesn't name them; see the cautions below.
- By priority:
  - P1: 65 entities (54 high, 11 medium) plus 15 decoders.
  - P2: 26 (15 high, 8 medium, 3 wiki-only).
  - P3: 9 stubs (5 high, 4 medium).
- **Decoders (15).**
  - 9 general gaming terms with no position: LitRPG, aggro, tank/DPS/healer, AoE, buffs/debuffs, grinding/XP, PvP, gacha, exploits/patches.
  - 6 gated at a cited Book 1 chapter: Magic Missile (ch7), cat-show titles (ch7), Gilmore Girls (ch15), Gossip Girl (ch36), clurichaun/laminak folklore (ch33), seeded worlds (ch3).
- **Aliases.** 55 aliases are marked as spoilers, each with a `safeFrom` position: race and class names, later nicknames, and names revealed later.
- **Priority balance.** P1 is 80 of 115 cards, more than the "roughly half" target. Every P1 entity does appear in Book 1, which is where the reader is. If the site wants fewer, the easiest to demote are scatterer, toe-ring, fireball-or-custard, goblin-dynamite, jug-o-boom and the general decoders.

## How positions were decided

1. **Wiki evidence**, from the cached pages, gives up to three claims per card:
   - the infobox `first_appearance`;
   - the first row of the wiki's *Book N Chapter Summaries* table that links the card's page;
   - the earliest `{{cite|book|chapter}}` reference on the page. The wiki cites almost every fact by chapter, which is the most useful thing it has.
2. **Independent evidence**: the first chapter of chapter-summaries.com whose summary, key events or character list mentions the subject.
3. **The rule** (in `tools/build_roster.py`): position = the later of (chapter-summaries.com's first mention, the earliest wiki claim).
   - So both sources say the subject has appeared by that chapter. One source being wrong-early can't put a card too early; that would take both being wrong-early.
   - If chapter-summaries.com only names the subject in a later book, we fall back to the wiki, but only when its infobox and summary row agree or the summary row states the first appearance. Those are the "wiki-only" cards.
4. **Six manual overrides**, each with its reason stored in the card:
   - `system-ai` (ch1);
   - `meadow-lark` (ch22);
   - `krakaren-clone` (moved later to ch34, so the portrait isn't early);
   - `grimaldi` (Book 2 ch10, the reveal);
   - `miriam-dom` (Book 2 ch14);
   - `anarchists-cookbook` (Book 3 ch8, the later of two candidates).
5. Every card's `firstSeen.chapterSource` lists each source with its URL, cached file and a short excerpt.

**Important semantics:** `firstSeen` is when the subject is first **mentioned**, not when it is fully explained. Some cards unlock early on a passing mention:
- `third-floor` (Book 1 ch3)
- `fourth-floor` (Book 1 ch4)
- `sixth-floor` (Book 1 ch31)
- `ninth-floor` (Book 1 ch43)
- `desperado-club` (Book 1 ch19)
- `grull` (Book 1 ch25, through the gauntlet's name)
- `skull-empire` and `prince-stalwart` (Book 1 ch44)

Card text must stay within what is known at `firstSeen`. Every further fact needs its own position. Use `chapters-book-1.md`/`-2.md` and the wiki's `{{cite}}` tags for that.

## Sources: what is reliable

- **Fan wiki (dungeon-crawler-carl.fandom.com), via its MediaWiki API.** It worked without any blocking.
  - Strong: chapter-summary tables for Books 1–8, `first_appearance` fields, and dense `{{cite|book|chapter}}` references.
  - Weaknesses:
    - Its Book 1 table is short, one or two lines per chapter.
    - Infobox `first_appearance` sometimes means "first on-page meeting" rather than first mention (Frank Q: infobox ch20, named ch13).
    - Some claims conflict with the other source (see cautions).
    - The *Book 1 Pop Culture References* page is an empty table.
    - Character pages mix every book's spoilers into one page, inside `{{Spoiler|book=N}}` blocks.
- **chapter-summaries.com.** Detailed summaries for every chapter of all 8 books, with key events and character lists.
  - Its About page (cached) says the summaries are **language-model drafts made from the book text**, with only targeted human review. That makes it independent of the wiki, which is why it is the cross-check, but individual sentences can be wrong.
  - It often describes people without naming them, so absence there doesn't mean absence from the book.
  - Its robots.txt allows crawling. Pages were fetched with 2–3 s gaps.
- **SuperSummary.** Blocked automated access (Vercel security checkpoint). Not used and not worked around.
- **Web search** (not cached) was used only for:
  - Book 9 status: no release date as of Nov 2026; working title reported as *The Beautiful Place*.
  - Ace edition info, and the absence of documented audiobook numbering differences.

## Chapter counts (`books.json`)

The wiki tables and chapter-summaries.com agree for all eight books.

| Book | Numbered chapters | Extras |
|---|---|---|
| 1 | 47 | Epilogue |
| 2 | 25 | Epilogue |
| 3 | 34 | Epilogue |
| 4 | 34 | Epilogue |
| 5 | 77 | Epilogue, four parts |
| 6 | 72 | Prologue, Epilogue, three parts |
| 7 | 87 | Prologue, Epilogue, four parts, 10 unnumbered named chapters |
| 8 | 98 | Epilogue, interludes, section headings |

Picker-relevant quirks:
- **Book 1's Chapter 1 comes before the "Part One" heading.**
- Book 7 has unnumbered named chapters between the numbered ones.
- The Ace hardcovers add a bonus novella part at the back of each book (*Backstage at the Pineapple Cabaret*). It is outside the chapter numbering; treat it as after the book.
- Open questions:
  - A SuperSummary URL hints at an interlude in Book 3 that neither of our sources lists.
  - Audiobook track numbering is unverified; there may be an intro-track offset.

## Gaps

- No wording-level source for Book 1 pop-culture references. Decoder sources for Gilmore Girls and the cat-show abbreviations (BWR, NW) are partly general knowledge and are flagged in the cards.
- Art descriptions come from wiki "Description/Appearance" sections and chapter-summaries.com, not from the book text. Minor visual details (colors, clothing) should be checked against the book where possible. Late-book stubs (Samantha, Juice Box, Shi Maria, Formidable, Fifth/Sixth/Ninth Floor) only have placeholder art notes, on purpose.
- The Book 2 chapter guide is lighter than Book 1's (2–3 lines per chapter). Book 3 has good sources too (wiki table with location subtitles, plus chapter-summaries.com) but wasn't written up.
- Each card's `wikiPages` lists the cached pages a writer should read. Facts inside `{{Spoiler|book=N}}` blocks on those pages belong to book N.

## Cautions for card writers

**Names and identities that change or are revealed later**
- **Hekla.** Shown unnamed on recaps; named only at Book 1 ch39 per chapter-summaries.com. The wiki says ch20. Her card is gated at ch39.
- **Mordecai.** His form changes every floor:
  - rat-like guildmaster on floor 1;
  - Bugaboo at Book 1 ch35;
  - incubus at Book 2 ch1.
  Describe only the current floor's form. His backstory (Skyfowl, Changeling, a former crawler) is told in Book 1 ch3.
- **Odette.** Her on-air look is a costume. Off camera (Book 1 ch29, chapter-summaries.com) she is a human former crawler who trained Mordecai.
- **Mongo.** Called a Mongoliensis from ch46. "Velociraptor" only in the Book 1 Epilogue.
- **Agatha.** Her very nature is a long-running mystery. Never use the wiki alias "Agent 22" (late-series).
- **Valtay.** Their parasitic nature is a Book 7 reveal ("brain worms" alias).
- **Florin / Prepotente / Miriam Dom.** Possibly not named in the Book 2 text until later; confidence is wiki-only. Miriam is hinted at, unnamed, in Book 1 ch47.

**Race and class changes (all Book 2 or later)**
- Carl: Primal, Compensated Anarchist (Book 2 ch2).
- Donut: Former Child Actor, with a different specialty each floor (Book 2 ch1).
- Elle: Frost Maiden (Book 3).
- Chris Andrews: Igneous, with a personality change (Book 3).
- Hekla: Amazonian (Book 2 ch7).
- Lucia Mar: Lajabless (Book 2 ch7).
- Katia: Doppelgänger, her looks keep changing.
- Prepotente becomes bipedal.
- Miriam: vampire (Book 5).

Keep all of these off Book 1 cards; the aliases carry their `safeFrom`.

**Deaths and status, one-way doors**
- Yolanda and Jack die in Book 1 ch38.
- Yvette dies in Book 1 ch43.
- The Maestro and Queen Ugloo on Stalwart's yacht (Book 2 ch19): the wiki says they died; chapter-summaries.com says "rumored aboard". Don't state it.
- Frank Q's end (Book 3 ch20).
- Hekla's and Eva's turn on Katia (Book 3).
- Zev's re-education (Book 3 Epilogue).

**Existence spoilers**
- Katia (joins Book 2 ch21).
- Samantha (Book 4).
- Juice Box (Book 4).
- Shi Maria (Book 6).
- Grull as a physical god (Book 3 ch33).
- The war god, the Cookbook's history, Princess Formidable.
- The bonus novella reveals mobs' fate after collapse.

All are stubs or gated, but their names must not appear in other cards' text before their positions.

**Tone.** Source material is crude in places (drug trade, sexual jokes, the "Sepsis Whore" item name, goblin babies). The cards' `writerNotes` flag where to soften it.

**Art.** Briefs are original descriptions written from text. Illustrators should not consult the wiki images: they are official covers and fan art, and the cache links to them.

## Blockers

None for the deliverables. Unverified items:
- audiobook chapter-track alignment;
- the possible Book 3 interlude;
- exact first-mention chapters for the 23 medium cards (all set conservatively).
