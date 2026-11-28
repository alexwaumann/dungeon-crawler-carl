<img src="assets/icon.svg" width="64" height="64" alt="">

# dungeon-crawler-carl

A spoiler-safe companion for reading *Dungeon Crawler Carl*: type a name, get a picture card, never get spoiled. Unofficial fan project.

- **Content authors and the illustrator:** read [CONTENT.md](CONTENT.md). That's all you need.
- **Stack:** Astro (static output), Preact islands, MiniSearch, Zod.

## Run it

```sh
npm install
npm run dev        # http://localhost:4321
npm run validate   # check content + spoiler leak check
npm test           # validator self-test against broken fixtures
npm run build      # validate, then build static site to dist/
npm run preview    # serve dist/
```

Requires Node 22.23.4+ (Astro 7).

## Deploy (Cloudflare Pages)

- Build command `npm run build`, output directory `dist`.
- To serve from a sub-path, set `BASE_PATH=/your-path/` at build time. All links and assets follow it.
- `public/_headers` sends `X-Robots-Tag: noindex`, every page has `<meta name="robots" content="noindex">`, and `robots.txt` disallows everything.

## How spoiler safety works

- Every page is a static shell. Content is rendered client-side by Preact islands (`client:only`), from **view models** built in `src/lib/spoilers.ts`. Hidden text is never put in the view model, so it never reaches the DOM or ARIA labels.
- Card data ships as one base64 blob (`virtual:dcc-data`, built by `src/lib/vite-plugin.ts`), so card text isn't plain or greppable in the built files. The illustrator-only `art` field is stripped.
- `npm run validate` runs `src/lib/leakcheck.ts`, which renders view models and search results at many positions and fails on any hidden string.
- Reader state (position, revealed ids, recently viewed) lives in `localStorage` under `dcc-companion:v1`. If storage is blocked, it falls back to memory.

## Layout

```
src/content/cards/<type>/<id>.json   one card per file (see CONTENT.md)
src/content/books.json               book titles + chapter counts
src/lib/schema.ts                    Zod schema, vocabularies, caps
src/lib/spoilers.ts                  position logic + view models
src/lib/search.ts                    MiniSearch index, ranking, sound-alike keys
src/lib/content-node.ts              loader + cross-card checks (Node)
src/lib/leakcheck.ts                 spoiler leak check
src/lib/store.ts                     reader state, export/import codes
src/components/                      Preact islands + UI
src/pages/                           /, /card/[id], /type/[type], /browse, /descend, /settings, /review
scripts/validate.ts, format-cards.ts
public/art/                          card portraits (<id>-<n>.webp)
```

`/review/?card=<id>` is a maintainer page (not linked in the nav). It shows a card at every position where it changes.

## Licence and credits

This is an unofficial fan project, not affiliated with Matt Dinniman or the publishers of *Dungeon Crawler Carl*. Different parts of the repo are under different terms:

| What | Where | Terms |
|---|---|---|
| Code | `src/` (except `src/content/`), `scripts/`, `pipeline/tools/`, build config | [MIT](LICENSE) |
| Card content | `src/content/`, `pipeline/roster.json`, `pipeline/chapters-book-*.md` | CC BY-SA. Adapted from the [Dungeon Crawler Carl fan wiki](https://dungeon-crawler-carl.fandom.com), so it stays under that wiki's share-alike licence ([Fandom licensing](https://www.fandom.com/licensing)). Credit the wiki if you reuse it. |
| Cached wiki pages | `pipeline/cache/` | CC BY-SA, as on the wiki. Unmodified wiki text. |
| Portraits | `public/art/` | No licence granted. Unofficial fan illustrations generated for this project; not official art. |

The Dungeon Crawler Carl names, characters and story belong to their author and publishers. Nothing here grants rights to them.
