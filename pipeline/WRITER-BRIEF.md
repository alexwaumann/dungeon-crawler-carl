# Card writer brief

Write the real content cards for your assigned card type(s) for a private fan companion site about the "Dungeon Crawler Carl" book series, in the repo at /Users/alex/.t3/projects/dungeon-crawler-crawl. Do the work yourself; do not start subagents. Do NOT git commit, push, or deploy.

## The situation
The site is for one reader who has just started Book 1. She searches a name and gets a short picture card. Spoiler safety is the whole point: every card, fact, chip, alias, and link carries the position (book, and chapter where confirmed) at which it stops being a spoiler, and the site hides everything past where she has read. A position that is too early spoils the book for her; one that is too late only hides something for a while. So when in doubt, tag later, and when a chapter cannot be confirmed use the book alone (which hides it until she finishes that book). Never set a chapter from memory. We do not have the book text.

The site itself is already built. A research worker has already chosen the cards and gathered sources. Four other writers are working on the other card types in the same checkout right now.

## Read first
- `CONTENT.md` (repo root): the exact card format, word caps, chip kinds, link relations, how `since` works, and how to validate. Follow it exactly.
- `pipeline/REPORT.md`: how positions were decided, which sources are reliable, and a list of cautions (names, species, classes, statuses, and identities that change or are revealed later). Read the cautions in full.
- `pipeline/roster.json`: the card list. Your cards are every entry whose `type` is one of your assigned types. Each entry gives the id, name, aliases with spoiler positions, `firstSeen` with its evidence, the cached wiki pages to read (`pipeline/cache/`), priority, and an `art` description.
- `pipeline/chapters-book-1.md` and `pipeline/chapters-book-2.md`: sourced chapter-by-chapter guides, for tagging individual facts.
- The existing sample cards under `src/content/cards/` show the house voice.

## What to write
One JSON file per roster entry at `src/content/cards/<type>/<id>.json`, using the roster's `id`, `type`, and `firstSeen` exactly. You own only the folder(s) `src/content/cards/<type>/` for your assigned type(s). Do not edit files anywhere else (no other card folders, no site code, nothing in `pipeline/`). Sample cards already in your folder(s) should be rewritten to the roster's version if the id is in your list, and deleted if their id is not in the roster at all or the roster gives that id a different type (the roster is authoritative; for example the roster lists `mongo` as a `crawler`, so the copy under `mob/` goes away and the crawler writer creates it).

For each card:
- Very few words. A tagline, icon chips, and at most six one-line facts. Pick the things a reader actually wants when she looks this up mid-chapter: who or what is this, why does it matter, how does it connect to things she knows. Write in a dry, lightly funny voice that fits the books; original wording only, never copied sentences.
- The tagline, and at least one or two facts and chips, must be safe at the card's `firstSeen`, so the card is useful the moment she meets it. Remember `firstSeen` is the first mention, which may be only a passing reference, so the tagline must not say more than she knows at that point.
- Give every later fact, chip value, alias, and link its own position. Use the wiki's `{{cite|book|chapter}}` references and `{{Spoiler|book=N}}` blocks in the cached pages and the chapter guides as evidence. If two sources disagree, use the later. If only a book is known, use the book alone. Facts from an epilogue, prologue, or interlude get the book alone.
- Where something changes over time (status, class, species, allegiance, appearance), use multiple chips of the same kind with different positions, as CONTENT.md describes, so she only ever sees the value as of her position.
- Carry over the roster's aliases (they include likely audiobook mishearings, which make search work), with their spoiler positions.
- Copy the roster's `art` description into the card's `art` field (trim to the cap). Leave `images` empty; the art is being produced separately and will be wired in afterwards.
- Links: connect each card generously to related cards, using ONLY ids that appear in `pipeline/roster.json` (any type). Each link needs a position that is at or after the point where the connection is known, and not before either card's `firstSeen`. Many links will point at cards other writers have not created yet, so the validator will report those as missing until everyone finishes; that specific error is expected and fine. Do not list the same connection from both sides if CONTENT.md says not to.
- Priority 1 cards (Book 1) deserve the most care and the fullest set of chapter-tagged facts, since that is what she is reading now. Priority 2 cards should be solid. Priority 3 cards are stubs: tagline, a couple of chips, one or two safe facts.
- `sources`: the wiki URLs you used.
- Decoder cards (if assigned): these explain outside knowledge the books assume. General gaming terms carry no position at all. Explain the idea in plain words for someone who does not play games, and where it helps, add one fact on how it shows up in the story, tagged with its position.

## Check your work
Run `npm run validate` (run `npm install` first if `node_modules` is missing) and fix every error in your own files; the only acceptable remaining errors are links to roster ids that another writer has not created yet, and errors in other writers' folders. Then, for at least your five most important cards, go through each fact and chip one more time against its evidence and ask: could a reader at exactly this position already know this? Fix anything that could not be known.

## Report back
The cards written, any roster entries you could not do and why, the facts whose positions you are least sure of (card id, fact, and what the evidence was), anything in the roster or sources you believe is wrong, and the validator's final state for your folders.
