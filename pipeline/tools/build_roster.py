"""Build pipeline/roster.json from roster_base + positions evidence + roster_text.
Run from pipeline/:  python3 -I tools/positions.py tools/positions.out.json && python3 -I tools/build_roster.py
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from roster_base import R
from roster_text import T, DECODERS

ev = json.load(open("tools/positions.out.json"))
idx = json.load(open("cache/index.json"))
CS_URL = {1: "https://chapter-summaries.com/books/dungeon-crawler-carl/chapters/",
          2: "https://chapter-summaries.com/books/carls-doomsday-scenario/chapters/",
          3: "https://chapter-summaries.com/books/the-dungeon-anarchists-cookbook/chapters/",
          4: "https://chapter-summaries.com/books/the-gate-of-the-feral-gods/chapters/",
          5: "https://chapter-summaries.com/books/the-butchers-masquerade/chapters/",
          6: "https://chapter-summaries.com/books/the-eye-of-the-bedlam-bride/chapters/",
          7: "https://chapter-summaries.com/books/this-inevitable-ruin/chapters/",
          8: "https://chapter-summaries.com/books/a-parade-of-horribles/chapters/"}
CS_FILE = {1: "dungeon-crawler-carl", 2: "carls-doomsday-scenario", 3: "the-dungeon-anarchists-cookbook",
           4: "the-gate-of-the-feral-gods", 5: "the-butchers-masquerade", 6: "the-eye-of-the-bedlam-bride",
           7: "this-inevitable-ruin", 8: "a-parade-of-horribles"}

def k(c):
    c = str(c).strip().lower().replace("chapter ", "")
    if c.startswith("epi"): return 999
    if c.startswith("pro") or c == "1. prologue": return -1
    try: return int(c)
    except: return None
def label(kk):
    return "Epilogue" if kk == 999 else ("Prologue" if kk == -1 else kk)

OVR = {
 "system-ai": (1, 1, "high", "CS Book 1 ch1 describes the robotic system voice announcing the dungeon; wiki infobox, summary row 1 and citations all say Book 1 ch1. (CS regex only matched the word 'AI' at ch8.)"),
 "meadow-lark": (1, 22, "high", "Wiki summary row 22 names Meadow Lark Elder Care Facility; CS ch22 describes the encampment of residents of a Wenatchee eldercare facility (name used in CS from ch27). Their signs are found in ch21."),
 "krakaren-clone": (1, 34, "high", "Wiki infobox and summary row 34 agree; CS describes the boss fight at ch34. CS ch32 only mentions the Krakaren name on a pamphlet and wiki cites ch33 for build-up; gated at the fight so the portrait is not early."),
 "grimaldi": (2, 10, "high", "Wiki summary row 10 and CS ch10: Carl enters the big top and meets Ringmaster Grimaldi, whose vine form is revealed there. The circus itself is named from ch4 (CS), but the card portrait shows the reveal."),
 "anarchists-cookbook": (3, 8, "medium", "CS Book 3 ch7: Carl picks a plain book from a prize carousel and it is identified as the Dungeon Anarchist's Cookbook; wiki Book 3 summary row 7 says only that he picks a book, and row 8 says the Cookbook is introduced. Using the later chapter. (The item page's Book 1 citation is about safe-room cameras, not the book.)"),
 "miriam-dom": (2, 14, "wiki-only", "Wiki summary row 14 says Miriam first features on that recap; wiki infobox says Book 1 ch47 (an unnamed mention of a woman with goats). CS describes her unnamed at Book 2 ch14 and first names her at Book 3 ch32."),
}

def wiki_claims(e):
    out = []
    for key in ("W-FA", "W-SUM", "W-CITE"):
        x = e.get(key)
        if x and x.get("chapter") is not None and k(x["chapter"]) is not None:
            out.append((x["book"], k(x["chapter"]), key))
    return out

def sources_for(e, chosen):
    s = []
    for key, nm in (("W-FA", "wiki infobox first_appearance"), ("W-SUM", "wiki chapter-summary row"), ("W-CITE", "wiki earliest {{cite}}")):
        x = e.get(key)
        if not x: continue
        page = e["pages"][0] if key != "W-SUM" else f"Book {x['book']} Chapter Summaries"
        ent = idx.get(page)
        url = ent["url"] if ent else ""
        ctx = x.get("raw") or x.get("context") or ""
        s.append({"source": nm, "position": f"Book {x['book']}, ch {x['chapter']}", "url": url,
                  "cached": "cache/" + ent["file"] if ent else None, "excerpt": re.sub(r"\s+", " ", ctx)[:200]})
    if e.get("CS"):
        x = e["CS"]
        s.append({"source": "chapter-summaries.com first mention", "position": f"Book {x['book']}, {x['chapter']}",
                  "url": CS_URL[x["book"]], "cached": f"cache/external/cs_{CS_FILE[x['book']]}.html",
                  "excerpt": re.sub(r"\s+", " ", x["context"])[:220]})
    return s

def first_seen(rid, e):
    wc = wiki_claims(e)
    cs = (e["CS"]["book"], e["CS"]["k"]) if e.get("CS") else None
    if rid in OVR:
        b, c, conf, why = OVR[rid]
        return {"book": b, "chapter": c}, conf, why
    if wc and cs:
        minW = min((b, c) for b, c, _ in wc)
        maxWbook = max(b for b, _, _ in wc)
        if cs[0] > maxWbook:
            # independent source names it only in a later book; fall back to explicit wiki statements
            fa = next(((b, c) for b, c, kk in wc if kk == "W-FA"), None)
            sm = next(((b, c) for b, c, kk in wc if kk == "W-SUM"), None)
            if sm and (fa == sm or fa is None):
                return {"book": sm[0], "chapter": label(sm[1])}, "wiki-only", "Wiki infobox and chapter-summary row agree (or the summary row states the first appearance); chapter-summaries.com describes the subject without naming it here and names it only in Book %d." % cs[0]
            return {"book": cs[0], "chapter": None}, "book-only", "Sources disagree across books; using the later book with no chapter."
        chosen = max(cs, minW)
        tight = (cs == chosen) and any((b, c) == chosen for b, c, _ in wc)
        if tight:
            return {"book": chosen[0], "chapter": label(chosen[1])}, "high", "Independent sources agree: chapter-summaries.com first mentions it here and a wiki field gives the same chapter."
        return {"book": chosen[0], "chapter": label(chosen[1])}, "medium", "Sources disagree on the exact chapter; using the later of the two sources' earliest mentions, so both sources place the subject at or before this chapter (true first mention may be a little earlier)."
    if wc and not cs:
        sm = next(((b, c) for b, c, kk in wc if kk == "W-SUM"), None)
        ci = next(((b, c) for b, c, kk in wc if kk == "W-CITE"), None)
        if sm and ci == sm:
            return {"book": sm[0], "chapter": label(sm[1])}, "wiki-only", "Only the wiki places it (summary row and citation agree); chapter-summaries.com does not name it."
        b = max(x[0] for x in wc)
        return {"book": b, "chapter": None}, "book-only", "Only one wiki field; chapter left empty."
    if cs:
        return {"book": cs[0], "chapter": None}, "book-only", "Only chapter-summaries.com places it; chapter left empty."
    return {"book": None, "chapter": None}, "none", "No source."

def alias_list(al):
    out = []
    for a, kind, safe in al:
        d = {"alias": a, "kind": kind}
        if safe:
            d["spoiler"] = True
            d["safeFrom"] = {"book": safe[0], "chapter": safe[1]}
        out.append(d)
    return out

roster = []
for rid, name, typ, pri, pages, rx in R:
    if rid not in T:
        continue
    t = T[rid]; e = ev[rid]
    fs, conf, why = first_seen(rid, e)
    extra = {"daniel-bautista": ["Grace Bautista 3"], "royal-court": ["Princess Posse"], "andrews-brothers": ["Meadow Lark"], "the-dungeon": ["Stairwells"], "hekla": ["Brynhild's Daughters"], "meadow-lark": ["Yolanda Martinez"]}.get(rid, [])
    wp = []
    for p in list(dict.fromkeys(pages + extra)):
        ent = idx.get(p)
        if ent: wp.append({"title": ent["title"], "cached": "cache/" + ent["file"], "url": ent["url"]})
    roster.append({
        "id": rid, "name": name, "type": typ, "priority": pri,
        "aliases": alias_list(t["aliases"]),
        "firstSeen": dict(fs, chapterSource=sources_for(e, fs), confidence=conf, confidenceNote=why),
        "wikiPages": wp,
        "art": t["art"],
        "artLater": [{"from": {"book": b, "chapter": c}, "description": d} for b, c, d in t.get("artLater", [])],
        "writerNotes": t.get("notes", ""),
    })

for did, name, pri, pos, src, aliases, art, notes in DECODERS:
    fs = {"book": pos[0], "chapter": pos[1]} if pos else {"book": None, "chapter": None}
    roster.append({
        "id": did, "name": name, "type": "decoder", "priority": pri,
        "aliases": [{"alias": a, "kind": "term"} for a in aliases],
        "firstSeen": dict(fs, chapterSource=[{"source": src}], confidence=("not-applicable" if not pos else "see-source"),
                          confidenceNote=("General term; safe at any point." if not pos else "Gated at the chapter where the book first uses the reference.")),
        "wikiPages": [], "art": art, "artLater": [], "writerNotes": notes,
    })

wp_map = {"decoder-buffs-debuffs": ["Glossary:Buff", "Glossary:Debuff"],
          "decoder-pvp": ["Player Killer Skull"], "decoder-magic-missile": ["Magic Missile"], "decoder-cat-shows": ["Donut"],
          "decoder-gilmore-girls": ["Rory", "Lorelai", "Book 3 Pop Culture References"], "decoder-gossip-girl": ["Book 1 Chapter Summaries", "Book 2 Pop Culture References"],
          "decoder-fae-folklore": ["Clurichaun", "Laminak"], "decoder-seeded-worlds": ["Syndicate", "Mordecai"],
          "decoder-loot-gacha": ["Loot Boxes"], "decoder-exploits": ["Upgrade Patch", "Chickenshit Exploit Achievement"]}
for r in roster:
    for p in wp_map.get(r["id"], []):
        ent = idx.get(p)
        if ent: r["wikiPages"].append({"title": ent["title"], "cached": "cache/" + ent["file"], "url": ent["url"]})

missing = [rid for rid, *_ in R if rid not in T]
doc = {
  "generated": "2026-11-27",
  "schema": {
    "type": "crawler | npc | mob | place | item | faction | system | decoder",
    "priority": "1 = needed in Book 1, 2 = Books 2-3, 3 = later stub",
    "firstSeen": "{book, chapter}: chapter is an integer, 'Epilogue', or null (null = hide until the whole book is finished). Decoders for general terms have book null = always safe.",
    "confidence": "high = independent sources agree on this exact chapter; medium = sources differ, value is the later (safer) one; wiki-only = only the fan wiki states it, with two wiki fields agreeing; book-only = chapter left null; see-source = decoder gated by a cited chapter",
    "aliases": "spoiler:true aliases carry safeFrom {book, chapter|null}; show them only after that position",
    "artLater": "later looks with the position from which they may be shown; chapter null = after finishing that book",
  },
  "count": len(roster),
  "cards": roster,
}
json.dump(doc, open("roster.json", "w"), indent=1, ensure_ascii=False)
from collections import Counter
print("cards", len(roster), "skipped(no text):", missing)
print(Counter(r["type"] for r in roster)); print(Counter(r["priority"] for r in roster))
print(Counter(r["firstSeen"]["confidence"] for r in roster))
for r in roster:
    if r["type"] != "decoder":
        print(f"{r['id']:28} P{r['priority']} {r['firstSeen']['book']}.{r['firstSeen']['chapter']}  {r['firstSeen']['confidence']}")
