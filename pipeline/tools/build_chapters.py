"""Render chapters-book-1.md and chapters-book-2.md from tools/chapters_b*.py + roster.json."""
import json, sys, os
sys.path.insert(0, os.path.dirname(__file__))
roster = json.load(open("roster.json"))["cards"]
SRC = {
 1: ("https://dungeon-crawler-carl.fandom.com/wiki/Book_1_Chapter_Summaries", "cache/Book_1_Chapter_Summaries.wikitext",
     "https://chapter-summaries.com/books/dungeon-crawler-carl/chapters/", "cache/external/cs_dungeon-crawler-carl.html", "Dungeon Crawler Carl"),
 2: ("https://dungeon-crawler-carl.fandom.com/wiki/Book_2_Chapter_Summaries", "cache/Book_2_Chapter_Summaries.wikitext",
     "https://chapter-summaries.com/books/carls-doomsday-scenario/chapters/", "cache/external/cs_carls-doomsday-scenario.html", "Carl's Doomsday Scenario"),
}
NOTES = {
 1: ["Hekla: the wiki table says the chapter 20 recap introduces her; chapter-summaries.com only names her (and Brynhild's Daughters) at chapter 39, and describes 'the woman with the Valkyrie helmet' on the chapter 31 recap. Safe choice for anything that names her: chapter 39.",
     "Le Mouvement: wiki says chapter 26 recap; chapter-summaries.com first names them at chapter 31. Use 31 for the name.",
     "Goblin Murder Dozer: chapter-summaries.com has it ambush Carl in chapter 2; the wiki table first mentions it in chapter 3. Either is early; the roster uses 3.",
     "Frank Q is known by name from chapter 13 (named as Rebecca W's killer) but is met in chapter 20.",
     "Odette's real appearance and history (human former crawler, Mordecai's trainer) are told off-camera in chapter 29 per chapter-summaries.com; the wiki table only says they talked about Mordecai's indentureship.",
     "Mongo is called a Mongoliensis from chapter 46; 'velociraptor' is only said in the Epilogue (chapter-summaries.com)."],
 2: ["Chapter 19: the wiki says the Maestro and Queen Consort Ugloo die on Stalwart's yacht; chapter-summaries.com says they were only rumored to be aboard. Do not state either as fact on a card gated before the Book 2 Epilogue; check Book 3 before writing anything about the Maestro's fate.",
     "Florin, Miriam Dom and Prepotente: the wiki says they are featured on the chapter 14 recap; chapter-summaries.com describes an alligator-headed gunman and a woman with goats there without naming them. Their names may not appear in the text until later; roster confidence is 'wiki-only'.",
     "Daniel Bautista is named (as the killer of a boss) in chapter 18 per the wiki; met in chapter 23. His relative Grace Bautista is found dead in chapter 6."],
}
def render(book, CH):
    w, wc, c, cc, title = SRC[book]
    L = [f"# Book {book}: {title} — chapter by chapter", "",
         "Reference for tagging facts by chapter. Paraphrased; every line is tagged with its source:",
         f"- **[W]** = fan wiki table *Book {book} Chapter Summaries* ({w}; cached at `{wc}`)",
         f"- **[C]** = chapter-summaries.com ({c}; cached at `{cc}`)",
         "- **[W+C]** = both sources say it (independent agreement; most reliable).",
         "",
         "A fact is only safe at or after the chapter it is listed under. Lines tagged only [C] come from a single third-party summary site whose text reads as machine-written; treat them as reliable for *where* something happens but double-check wording-level detail. 'Cards' lists roster entries whose `firstSeen` is that chapter (from `roster.json`).",
         "", "## Discrepancies to know about", ""] + [f"- {n}" for n in NOTES[book]] + [""]
    for lab, items in CH.items():
        head = lab if not lab.isdigit() else f"Chapter {lab}"
        L.append(f"## {head}")
        for tag, txt in items:
            t = {"W": "[W]", "C": "[C]", "WC": "[W+C]"}[tag]
            L.append(f"- {t} {txt}")
        key = int(lab) if lab.isdigit() else lab
        cards = [r["id"] for r in roster if r["firstSeen"]["book"] == book and r["firstSeen"]["chapter"] == key]
        if cards: L.append(f"- Cards first seen here: {', '.join('`'+x+'`' for x in cards)}")
        L.append("")
    return "\n".join(L)
from chapters_b1 import CH as C1
from chapters_b2 import CH as C2
open("chapters-book-1.md", "w").write(render(1, C1))
open("chapters-book-2.md", "w").write(render(2, C2))
n1 = sum(len(v) for v in C1.values()); n2 = sum(len(v) for v in C2.values())
print("lines", n1, n2)
for C in (C1, C2):
    from collections import Counter
    print(Counter(t for v in C.values() for t, _ in v))
