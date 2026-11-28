# Source cache

- `*.wikitext`: raw wikitext of fan-wiki pages (https://dungeon-crawler-carl.fandom.com), fetched 2026-11-27 through the MediaWiki API (`action=query&prop=revisions&rvprop=content`, 20 titles per request, 1.5 s between requests, generic User-Agent). The API allowed automated access; no workaround was needed.
- `index.json`: page title → `{file, url, revid, revTimestamp, fetched, bytes}`. Redirect titles that were requested appear as extra keys with `redirectFrom`.
- `external/`: non-wiki pages (chapter-summaries.com) as raw HTML, with `external/index.json` and parsed JSON in `external/parsed/` (one record per chapter: summary, Key Events, Characters Appearing). **Not kept in git**: it is another site's content. Recreate it locally with `tools/cs_extract.py` if needed.

Wiki pages carry the wiki's own spoiler banners (`{{SpoilH|N}}`) and `{{Spoiler|book=N|...}}` blocks. Text inside those blocks is a spoiler for that book. Most facts carry `{{cite|book|chapter}}` references, which are a useful (but not exhaustive) chapter source.

Re-fetch / extend: `python3 -I tools/fetch_wiki.py cache "Page Title" ...` from `pipeline/`.

The wiki text in this folder is from the Dungeon Crawler Carl fan wiki and is licensed CC BY-SA, as on the wiki itself.
