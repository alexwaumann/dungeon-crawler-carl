# Writing cards

This is the only document you need to add or edit content. One card = one JSON file. The site is spoiler-safe only if the `since` tags in these files are right, so most of this page is about those.

**Contents:** [Quick start](#quick-start) · [Full example](#a-full-example) · [Fields](#fields) · [since](#since-the-spoiler-position) · [Chips](#chips) · [Links](#links) · [Caps](#word-caps-and-limits) · [Images](#images-for-the-illustrator) · [Checking your work](#checking-your-work) · [Style](#style-rules)

---

## Quick start

1. Create `src/content/cards/<type>/<id>.json`. The folder must match `type`, and the file name must match `id`.
2. Fill it in using the example below.
3. Run `npm run validate` and fix anything it reports.
4. Open `/review/?card=<id>` (run `npm run dev` first) and check what a reader sees at each position.

The eight types and their folders. The site shows the plain label, never the key; the key is what goes in `type` and in the folder name, and it never changes.

| `type` | Shown on the site as | Use for | Colour |
|---|---|---|---|
| `crawler` | Crawler / Crawlers | Crawlers (Carl, Donut, other contestants) | cyan |
| `npc` | Character / Other characters | Non-crawler characters, including aliens, hosts, guides and gods | magenta |
| `mob` | Creature / Creatures & bosses | Mobs, bosses and pet-class mobs | red |
| `place` | Place / Places | Places and dungeon floors | green |
| `item` | Item / Items | Gear, loot and consumables | gold |
| `faction` | Faction / Factions | Corporations, guilds, parties, governments | violet |
| `system` | Rules & show / Game rules & the show | Game mechanics, the show, classes, races, boxes, skills | amber |
| `decoder` | Term / Terms & references | Outside knowledge the books assume: gaming slang, pop culture, in-universe background | lime |

The labels and the one-line subtitles on the Browse page live in `src/components/meta.tsx`.

---

## A full example

`src/content/cards/mob/mongo.json`:

```json
{
  "id": "mongo",
  "name": "Mongo",
  "say": "MONG-go",
  "type": "mob",
  "firstSeen": { "book": 1, "chapter": 46 },
  "tagline": "Tiny dinosaur pet who attacks everything. Loves pet biscuits.",
  "aliases": [
    { "text": "Mongo the raptor" },
    { "text": "Murder Chicken", "since": { "book": 3 } }
  ],
  "images": [
    { "src": "mongo-1.webp" },
    { "src": "mongo-2.webp", "since": { "book": 3, "chapter": 7 } }
  ],
  "art": "Small two-legged raptor-like dinosaur with pink, blue and red feathers, beady reptilian eyes, mid-pounce.",
  "chips": [
    { "kind": "species", "value": "Mongoliensis" },
    { "kind": "role", "value": "Pet", "since": { "book": 1, "chapter": 47 } },
    { "kind": "danger", "value": 2 },
    { "kind": "danger", "value": 4, "since": { "book": 3, "chapter": 7 } }
  ],
  "facts": [
    { "id": "reward-room", "text": "Won in a pet reward room on the Second Floor." },
    { "id": "nose", "text": "Bites Donut on the nose, even after bonding.", "since": { "book": 1, "chapter": 47 } },
    { "id": "velociraptor", "text": "Earth calls his species a velociraptor.", "since": { "book": 1 } },
    { "id": "pony", "text": "Grows to the size of a pony.", "since": { "book": 3, "chapter": 7 } }
  ],
  "links": [
    { "to": "donut", "relation": "see-also" }
  ],
  "sources": ["https://dungeon-crawler-carl.fandom.com/wiki/Mongo"]
}
```

(The real `mongo.json` in the repo differs: it is a `crawler` card, and Donut's card holds the `pet` link. The "Murder Chicken" `since` above is only an illustration.)

What a reader sees with this card:

| Reader is at | Sees |
|---|---|
| Book 1, Ch. 45 | Nothing. Links to Mongo show as a locked tile: "Something from Book 1, Ch. 46". |
| Book 1, Ch. 46 | Name, tagline, image 1, species, danger 2, the reward-room fact. Three facts show as redaction bars. |
| Book 1, Ch. 47 | The above, plus role "Pet" and the "nose" fact. |
| End of Book 1 | The above, plus the velociraptor fact. |
| Book 3, Ch. 7 | Image 2 replaces image 1, danger becomes 4, the pony fact appears. "Murder Chicken" is still hidden. |
| End of Book 3 | The above, plus the "Murder Chicken" alias. |

---

## Fields

| Field | Required | What it is |
|---|---|---|
| `id` | yes | kebab-case (`a-z`, `0-9`, `-`). Must equal the file name. Never change it once published: it is the URL, and readers' reveal history refers to it. |
| `name` | yes | Display name. Max 40 characters and 6 words. |
| `say` | no | Short pronunciation cue, e.g. `"MOR-deh-kai"`. Max 32 characters. |
| `type` | yes | One of the eight types. Must match the folder. |
| `firstSeen` | yes (except `decoder`) | When the reader first meets this. A [since](#since-the-spoiler-position). Until then the whole card is locked. |
| `tagline` | yes | One line, max **12 words**. Shown on every tile. It must be safe at `firstSeen`. |
| `intro` | no | One line for a reader who is part-way through the card's first chapter. See [intro](#intro-the-chapter-she-is-reading). Max **14 words**, 100 characters. |
| `introPicture` | no | Set to `false` when the first picture shows more than the intro line says (a face the book has not shown yet). The introduction then goes without a picture. |
| `aliases` | no | Other names: `{ "text", "since"? }`. Include nicknames, titles, and **audiobook mishearings** ("Mordekai", "Kwa tin"). They make search work. Max 12, 40 characters each. Don't add a plain English word that the name already contains ("level" on *Stats, Levels…*, "boss" on *Bosses*): search already finds it by prefix, and an ordinary word as an alias of a card that unlocks later trips the leak check every time another card uses that word. |
| `images` | no | Portraits: `{ "src", "since"? }`. The newest one the reader may see is shown. Max 6. See [Images](#images-for-the-illustrator). |
| `art` | no | Plain description of the subject for the illustrator. **Never shown on the site.** Max 80 words. |
| `chips` | no | Small icon facts: `{ "kind", "value", "since"? }`. Max 10. See [Chips](#chips). |
| `facts` | no | Max **6** facts: `{ "id", "text", "since"? }`. Text max **16 words**. |
| `links` | no | Connections to other cards: `{ "to", "relation", "since"? }`. Max 16. See [Links](#links). |
| `sources` | no | `https://` URLs of the wiki pages the facts came from. Max 6. Shown under "Credits" with a spoiler warning. |

Unknown fields are an error, so a typo such as `"tagLine"` is caught.

Fact `id`s are kebab-case and must be unique within the card. Keep them stable, because a reader's revealed facts are remembered by id. They are never shown, but **do not put spoilers in them** (use `class-change`, not `becomes-agent-provocateur`).

---

## `since`: the spoiler position

A `since` says when something stops being a spoiler:

```json
{ "book": 2, "chapter": 14 }   // safe once the reader has finished Book 2, Chapter 14
{ "book": 2 }                  // safe only once the reader has finished ALL of Book 2
```

The reader picks the chapter she is **reading**. Everything up to the chapter before it counts as finished: anything whose `since` is at or before that is shown. Everything else is hidden, including the rest of the chapter she is in. The one thing she gets from that chapter is an [introduction](#intro-the-chapter-she-is-reading) to a card whose name she types.

**Rules:**

1. **No chapter means the end of the book.** If you only know the book, write `{ "book": N }`. The item stays hidden until the reader finishes that book. This is deliberate: when unsure, hide. Never guess an early chapter. "End of the book" includes the epilogue: the picker's last tile reads "47 + epilogue", so tag anything from an epilogue with the book only.
2. **Leave out `since` to inherit `firstSeen`.** An alias, image, chip, fact or link without `since` appears together with the card.
3. **Nothing may be earlier than the card's `firstSeen`.** The validator rejects it, because it would leak before the card itself.
4. **When in doubt, go later.** A slightly late `since` costs the reader one extra redaction bar. A slightly early one spoils the book.
5. **`decoder` cards** usually have no `firstSeen` at all and are always visible. A decoder about an in-universe secret should have a `firstSeen`.
6. Chapter numbers must exist in `src/content/books.json`. That file is **provisional**: its chapter counts are lower bounds and will be replaced with verified numbers.

How each hidden thing behaves:

| Hidden thing | What the reader sees |
|---|---|
| Fact | A redaction bar in place: "Spoiler until Book 1, Ch. 20" or "Spoiler until end of Book 2". A fact dated to the chapter she is reading says "From this chapter" instead. She can press and hold to reveal it. |
| Alias, chip value, newer image | Nothing at all, and no hint that anything changes later. |
| Link | Nothing, until the link's own `since`. |
| A whole card (before `firstSeen`) | A locked tile: type icon + "Someone/Something from Book N, Ch. M", revealable by press and hold. Revealing it shows an **introduction** only: the name, how to say it, the `intro` line and (with an intro line) the first image. No tagline, aliases, chips or links, and every fact stays individually hidden. |

### `intro`: the chapter she is reading

A reader looks things up while she reads, so the card she wants is usually one from the chapter she is in. That card is still locked, because a card dated to a chapter can hold that chapter's ending (a `status: Dead` chip, the last fact). So a card from her current chapter opens as an introduction:

- If she types the card's **whole name or alias** in search (or a spelling that sounds the same), the introduction opens with no press and hold. Typing the name is taken as proof she has reached it. Part of a name still gives a locked tile. Lists and link tiles never open this way.
- The introduction shows the name, the `intro` line and the first picture. Everything else waits until she finishes the chapter.

Rules for the `intro` line:

1. **Write it for the moment the name first comes up, and no later.** Say who or what this is using only what the book has told the reader by that sentence: "A small jeweled tiara from Donut's legendary box", not what the tiara turns out to do three pages on. The tagline is usually *not* safe to reuse, because it is written with the whole chapter in mind.
2. **Check it against the book's text.** Find the first mention in the `firstSeen` chapter and read up to it. If you cannot check the text, leave `intro` out: the card still opens, with its name and type only. Never write one from memory or from a wiki summary.
3. **It may mention things that chapter has already shown** by that point, and anything from earlier chapters. It must not mention anything later. The validator catches a name, alias or fact from a later chapter, and the card's own later details. It cannot check order inside a chapter; that part is on you.
4. **The first picture comes with it.** If that picture shows more than the line says (the character is only named, on a corpse or in someone's story, and not seen until later), set `"introPicture": false`.
5. `intro` is only useful on a card whose `firstSeen` has a chapter.

---

## Chips

Chips are short, iconic facts shown as pills under the name. Values are max **3 words / 24 characters**.

| `kind` | Value | Shows as | Example |
|---|---|---|---|
| `species` | text | DNA icon | `"Human"`, `"Rat-kin"` |
| `class` | text | cap icon | `"Compensated Anarchist"` |
| `role` | text | badge icon | `"Game guide"`, `"Pet"`, `"Party leader"` |
| `status` | text | heartbeat icon | `"Alive"`, `"Dead"`, `"Missing"`, `"Collapsed"` |
| `level` | whole number 1–999 | "Lv 50" | `50` |
| `floor` | whole number 1–18 | "Floor 3" | `3` |
| `allegiance` | text | shield icon | `"Syndicate"` |
| `danger` | whole number 1–5 | 1–5 red pips | `4` |
| `rarity` | text | sparkle icon | `"Legendary"` |
| `owner` | text | hand icon | `"Carl"` |
| `theme` | text | palette icon | `"Tutorial fantasy"` |

**Values that change over time:** add several chips of the same kind with different `since`. Only the latest one the reader is allowed to see is shown, with no hint of later values:

```json
{ "kind": "class", "value": "Compensated Anarchist", "since": { "book": 2, "chapter": 2 } },
{ "kind": "class", "value": "Agent Provocateur", "since": { "book": 5, "chapter": 1 } }
```

Several chips of the same kind with the *same* `since` all show together (for example two allegiances at once).

**Floor cards:** a dungeon floor is a `place` card with one `floor` chip that has **no `since`** (e.g. `{ "kind": "floor", "value": 1 }`) plus a `theme` chip. That is what puts it on the Descent rail. On a character, `floor` chips with `since` mean "currently on floor N", and they place the character under that floor on the rail.

---

## Links

A link is written **once**, on one card, from that card's point of view ("this card *relation* that card"). The other direction appears automatically. Writing both directions is an error.

| `relation` | Shown on this card | Shown on the other card |
|---|---|---|
| `ally` | Ally | Ally |
| `enemy` | Enemy | Enemy |
| `family` | Family | Family |
| `party` | Party | Party |
| `pet` | Pet | Pet of |
| `guide-of` | Guide to | Guide |
| `member-of` | Member of | Member |
| `leads` | Leads | Led by |
| `runs` | Runs | Run by |
| `owns` | Owns | Owned by |
| `located-in` | Found in | Contains |
| `sponsor-of` | Sponsors | Sponsor |
| `boss-of` | Boss of | Boss |
| `variant-of` | Variant of | Variant |
| `see-also` | See also | See also |

Examples: Donut has `{ "to": "mongo", "relation": "pet" }`. Mordecai has `{ "to": "carl", "relation": "guide-of" }`. A boss has `{ "to": "first-floor", "relation": "boss-of" }`.

A link's `since` is when the *relationship* becomes known, which can be later than either card's `firstSeen`. If the link is visible but the other card hasn't been met yet, the reader sees a locked tile ("Something from Book 1, Ch. 46"). So only link to a card early if the connection itself is not a spoiler.

The card page draws up to 8 links as a radial map (edge colour = relation) and lists all of them below it.

---

## Word caps and limits

These are enforced by the schema. `npm run validate` fails if any is broken.

| Thing | Limit |
|---|---|
| tagline | 12 words, 90 characters |
| intro | 14 words, 100 characters |
| fact text | 16 words, 120 characters |
| facts per card | 6 |
| name | 6 words, 40 characters |
| alias | 40 characters; 12 per card |
| chip value | 3 words, 24 characters; 10 chips per card |
| say | 32 characters |
| art | 80 words |
| images | 6 per card |
| links | 16 per card |
| sources | 6 per card |

---

## Images (for the illustrator)

- **Style:** original portraits in an inked **linocut** style, with **cyan and magenta rim light** on a **charcoal** background. Never use, trace or imitate official cover art, logos, or fan-wiki images.
- **Brief:** each card's `art` field describes the subject. It is the authority (not the art note in `pipeline/roster.json`, which some writers corrected). Do not depict anything that isn't safe at the image's own `since`.
- **Where:** the illustrator drops square PNGs into `pipeline/art/<card-id>.png`; `npm run art` turns each into `public/art/<card-id>-<n>.webp` and adds it to the card as its **first** `images` entry. Hand-made files go flat in `public/art/`.
- **Names:** `<card-id>-<n>.<ext>`, numbered from 1: `public/art/mongo-1.webp`, `public/art/mongo-2.webp`.
- **Format:** `.webp` preferred (also allowed: `.avif`, `.png`, `.jpg`). **Square**, 800 × 800 px, ideally under 200 KB. Every art frame on the site (tiles, card page, floors view, link rows) is a square, so a square image is shown whole. Keep the subject centred with some margin.
- **Later versions:** a new look later in the story is a new file with a `since`, e.g. `{ "src": "mongo-2.webp", "since": { "book": 3, "chapter": 7 } }`. The reader sees the newest one she is allowed to see.
- **In the JSON**, `src` is just the file name (`"mongo-1.webp"`), not a path.
- **`npm run art`** is safe to run any time: it only re-encodes a PNG that changed, never removes or renumbers existing image entries, and leaves a card alone if it already has a hand-made first image. It prints PNGs with no matching card and cards that still have no image.
- **Holding an image back:** if a portrait shows more than is safe when the card unlocks, list it in `scripts/art-hold.json`: under `hold` to skip it until it is redrawn, or under `dated` with a `since` to import it dated later than the card's `firstSeen` (for a portrait that is right, but shows a look the reader only sees a few chapters after the card unlocks).
- Cards without images show a generated emblem in the type colour, so images can arrive at any time.

The validator fails if a referenced file is missing, or if its name doesn't start with the card id.

---

## Checking your work

```sh
npm install           # once
npm run validate      # check every card + spoiler leak check
npm run format        # tidy all card files (key order, one-line small objects)
npm run art           # import new portraits from pipeline/art/ (see Images)
npm run dev           # live site at http://localhost:4321
npm run build         # validate, then build the static site into dist/
```

`npm run validate` fails with a file name and a plain message for:

- schema errors (missing or unknown fields, wrong types, bad ids)
- word caps and limits
- duplicate ids, `id` ≠ file name, `type` ≠ folder
- links to cards that don't exist, links to self, links written in both directions
- any alias, image, chip, fact or link whose `since` is earlier than the card's `firstSeen`
- chapters that don't exist in `books.json`
- an `intro` line that holds anything still hidden after the card's first chapter
- image files that are referenced but missing from `public/art/`
- **leaks:** for a sample of reader positions (every book's start, middle and end, plus just before and at every `since` used anywhere), it computes exactly what a reader can see (card pages, link tiles, search results) and fails if any hidden text is in it. Details:
  - It compares **whole words and phrases**, ignoring case, accents and punctuation, and allowing a plural `s`: a hidden "Hekla" is caught in "Hekla's", but a hidden "race" is not caught in "Grace".
  - It scans **every card's visible text**, so a later name or alias written into another card's earlier fact or tagline fails. Fixed labels (chip kinds, relation names, "Spoiler until …") are not scanned, and neither are fact `id`s, which are never displayed.
  - Hidden **chip values** are checked on their own card only (a later "Dead" or "Cat" on one card says nothing about another), and image names must match exactly.
  - A hidden string that is *also* a visible name, alias, chip value or fact elsewhere (for example the same alias on a decoder card) is not treated as secret.
  - Revealing a not-yet-met card is checked against what is visible at that card's `firstSeen`.

`npm test` runs the validator against deliberately broken cards to prove each check works.

**Review page:** `/review/?card=<id>` shows the card side by side as a fresh reader sees it at each position where something about it changes. It isn't linked from the menu. Use it to check your tagging by eye.

---

## Style rules

- **Few words.** Chips and icons carry what they can. A fact is one short line, not a paragraph.
- **Tagline = who/what in one breath**, safe at `firstSeen`.
- **Present tense, no hedging.** "Bites Donut on the nose", not "is known to sometimes bite".
- **One fact = one thing**, so each can be revealed on its own.
- **Only facts you can source.** Put the wiki page in `sources`. Wiki text is CC BY-SA: rewrite it in your own words, don't paste it.
- **Never put a spoiler where it can't be hidden:** in `name`, `tagline`, `id`, a fact `id`, an image file name, or the `art` description of an early image.
