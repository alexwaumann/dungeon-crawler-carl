# Agent notes

A spoiler-safe fan companion site for the Dungeon Crawler Carl books. Static Astro site; content is one JSON file per card.

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): summary`, lower-case, imperative, no trailing full stop.

- Types: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`, `build`.
- Useful scopes here: `cards`, `art`, `site`, `validator`, `pipeline`.
- Examples: `fix(cards): move boss-tier aliases to chapter 12`, `feat(art): add portraits for late-series stubs`.

## Branches and merging

- Work on a branch, never directly on `main`.
- `main` only moves forward: merge with `git merge --ff-only <branch>`. No merge commits. If the branch is behind `main`, rebase it first.
- Set this once per clone so git refuses anything else: `git config merge.ff only && git config pull.ff only`.

## Working on content

- Read `CONTENT.md` before adding or editing cards. It defines the card format, the word caps, and how spoiler positions (`since`) work.
- Book 1 cards were checked against the book's own text, chapter by chapter; later books still rest on the wiki sources in `pipeline/`. The book text is not kept in this repo.
- Spoiler positions fail towards hidden: when a chapter is not confirmed by the sources in `pipeline/`, use the book alone or a later chapter. Never set a chapter from memory.
- The reader picks the chapter she is reading; that chapter's cards open as an introduction only (name, `intro` line, first picture). Write an `intro` line only with the book's text in front of you, for the moment the name first comes up. Book 1 has them; later books have none until their text can be checked.
- Card art must show only what is known when the card first unlocks. `scripts/art-hold.json` lists images that are held back or dated later.

## Checks

- `npm run validate`: schema, links, word caps, and the spoiler-leak check.
- `npm test`: the validator's self-test.
- `npm run build`: runs the validator, then builds into `dist/`.
- `npm run art`: imports `pipeline/art/<id>.png` into `public/art/` and wires it into the card.

All three checks must pass before committing content changes.

## Deploy

Cloudflare Pages project `dungeon-crawler-carl`, served at https://dungeon-crawler-carl-8yi.pages.dev/.

```sh
npm run build
npx wrangler pages deploy dist --project-name dungeon-crawler-carl --branch main
```
