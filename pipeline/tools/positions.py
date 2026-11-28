"""Compute first-seen evidence for each roster entry.

Sources:
  W-FA   wiki infobox `first_appearance` of the primary page
  W-SUM  first chapter row of the wiki "Book N Chapter Summaries" tables (books 1-3) linking any of the card's pages
  W-CITE earliest {{cite|book|chapter}} on the card's primary page
  CS     first chapter of chapter-summaries.com (books 1-8) whose text matches the card's regex

Rule (see REPORT.md): chapter is set only when the independent sources (wiki vs CS) both place
the subject at or before some chapter of the same book; we take chapter = max(CS, earliest wiki claim)
so both sources agree the subject has been seen by then. If only one source exists, chapter = null.
Run from pipeline/:  python3 -I tools/positions.py out.json
"""
import json, re, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from roster_base import R

idx = json.load(open("cache/index.json"))
def canon(t):
    e = idx.get(t) or idx.get(t[:1].upper() + t[1:])
    return e["title"] if e else t
def key(c):
    c = str(c).strip().lower()
    if c in ("prologue", "pro", "1. prologue"): return -1
    if c.startswith("epilogue") or c == "epi": return 999
    m = re.match(r"(?:chapter )?(\d+)$", c)
    return int(m.group(1)) if m else None

# wiki summary rows
rows = []  # (book, chapter_label, text)
for b in (1, 2, 3):
    t = open(f"cache/Book_{b}_Chapter_Summaries.wikitext").read()
    for row in re.split(r"\n\|-\n", t):
        m = re.match(r"\|'''([^']+)'''", row.strip())
        if m and key(m.group(1)) is not None:
            rows.append((b, m.group(1), row))

# CS chapters
cs = []
for b in range(1, 9):
    for ch in json.load(open(f"cache/external/parsed/cs_book{b}.json")):
        k = key(ch["title"])
        if k is None: continue
        txt = "\n".join(v for kk, v in ch.items() if kk not in ("title", "Themes"))
        cs.append((b, ch["title"], k, txt))

def page_text(title):
    e = idx[canon(title)]
    return open("cache/" + e["file"]).read(), e

out = {}
for rid, name, typ, pri, pages, rx in R:
    rec = {"pages": [], "W-FA": None, "W-SUM": None, "W-CITE": None, "CS": None}
    txt, e = page_text(pages[0])
    fa = re.findall(r"\|\s*first_appearance\s*=\s*([^\n|]*)", txt)
    fa = [x.strip() for x in fa if x.strip()]
    if fa:
        m = re.search(r"Book\s*(\d+)\D+(\d+|Epilogue|Prologue)", fa[0], re.I) or re.search(r"Chapter\s*(\d+)\D+Book\s*(\d+)", fa[0])
        if m and "Chapter" in fa[0] and fa[0].strip().startswith("Chapter"):
            rec["W-FA"] = {"book": int(m.group(2)), "chapter": m.group(1), "raw": fa[0]}
        elif m:
            rec["W-FA"] = {"book": int(m.group(1)), "chapter": m.group(2), "raw": fa[0]}
        else:
            mb = re.search(r"Book\s*(\d+)", fa[0])
            rec["W-FA"] = {"book": int(mb.group(1)) if mb else None, "chapter": None, "raw": fa[0]}
    cites = [(int(a), b.strip()) for a, b in re.findall(r"\{\{cite\|(\d+)\|([^}|]*)", txt) if key(b) is not None]
    if cites:
        a, b = min(cites, key=lambda x: (x[0], key(x[1])))
        i = txt.find("{{cite|%d|%s" % (a, b))
        rec["W-CITE"] = {"book": a, "chapter": b, "context": re.sub(r"\s+", " ", txt[max(0, i - 200):i])[-200:]}
    targets = {canon(p) for p in pages}
    for b, lab, row in rows:
        links = {canon(l.strip()[:1].upper() + l.strip()[1:]) for l in re.findall(r"\[\[([^\]|#]+)", row)}
        if links & targets:
            rec["W-SUM"] = {"book": b, "chapter": lab, "context": re.sub(r"\s+", " ", row)[:300]}
            break
    crx = re.compile(rx)
    for b, lab, k, t in cs:
        m = crx.search(t)
        if m:
            rec["CS"] = {"book": b, "chapter": lab, "k": k, "context": t[max(0, m.start() - 150): m.end() + 150].replace("\n", " ")}
            break
    rec["pages"] = [canon(p) for p in pages]
    out[rid] = rec

json.dump(out, open(sys.argv[1], "w"), indent=1, ensure_ascii=False)
for rid, r in out.items():
    f = lambda x: f"{x['book']}.{x['chapter']}" if x else "-"
    print(f"{rid:28} FA={f(r['W-FA']):12} SUM={f(r['W-SUM']):12} CITE={f(r['W-CITE']):12} CS={f(r['CS'])}")
