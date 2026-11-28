"""Build pipeline/books.json from cached wiki chapter-summary tables + chapter-summaries.com TOCs."""
import json, re
idx = json.load(open("cache/index.json"))
BOOKS = [
 (1,"Dungeon Crawler Carl","Dungeon Crawler Carl (Book)","dungeon-crawler-carl","Sep 21, 2020 paperback (self-published); Ace print edition Aug 2024; audiobook Jan 28, 2021"),
 (2,"Carl's Doomsday Scenario","Carl's Doomsday Scenario (Book)","carls-doomsday-scenario","Jan 2021 paperback/ebook; audiobook Apr 22, 2021; Ace print Sep 2024"),
 (3,"The Dungeon Anarchist's Cookbook","Dungeon Anarchist's Cookbook (Book)","the-dungeon-anarchists-cookbook","Mar 19, 2021; audiobook May 14, 2021; Ace print Oct 2024"),
 (4,"The Gate of the Feral Gods","The Gate of the Feral Gods (Book)","the-gate-of-the-feral-gods","2021; audiobook Sep 16, 2021"),
 (5,"The Butcher's Masquerade","The Butcher's Masquerade (Book)","the-butchers-masquerade","Kindle Feb 19, 2022; audiobook May 26, 2022"),
 (6,"The Eye of the Bedlam Bride","The Eye of the Bedlam Bride (Book)","the-eye-of-the-bedlam-bride","Kindle Jul 2, 2023; audiobook Sep 1, 2023"),
 (7,"This Inevitable Ruin","This Inevitable Ruin (Book)","this-inevitable-ruin","Paperback Nov 3, 2024; Kindle Nov 11, 2024; audiobook Feb 11, 2025"),
 (8,"A Parade of Horribles","A Parade of Horribles (Book)","a-parade-of-horribles","Paperback, ebook and audiobook May 12, 2026"),
]
FLOORS = {1:"Floors 1-2",2:"Floor 3",3:"Floor 4",4:"Floor 5",5:"Floors 6-7",6:"Floor 8",7:"Floor 9",8:"Floor 10 onward"}  # from the theme field of each wiki chapter-summary page; floor names past the reader's book are spoilers
out = []
for n, title, page, cs, pub in BOOKS:
    t = open(f"cache/Book_{n}_Chapter_Summaries.wikitext").read()
    seq = []
    for m in re.finditer(r"^\|'''([^']+)'''", t, re.M):
        lab = m.group(1).strip()
        if lab == "Versus": continue  # Book 1 ch24 summary text, not a chapter label
        if re.fullmatch(r"\d+", lab): seq.append({"label": lab, "kind": "chapter", "number": int(lab)})
        elif lab.lower() == "epilogue": seq.append({"label": "Epilogue", "kind": "epilogue"})
        elif lab.lower() == "prologue": seq.append({"label": "Prologue", "kind": "prologue"})
        elif re.match(r"(?i)part|[IVX]+\.|horrible|heat", lab): seq.append({"label": lab, "kind": "part-heading"})
        else: seq.append({"label": lab, "kind": "unnumbered-chapter"})
    nums = [s["number"] for s in seq if s["kind"] == "chapter"]
    csraw = open(f"cache/external/cs_{cs}.html").read()
    cscount = re.search(r"(\d+) Chapters[^<]*", csraw).group(0).strip()
    ent = idx[page]
    out.append({
      "number": n, "title": title, "floors": FLOORS[n],
      "numberedChapters": max(nums), "numberedChaptersContiguous": nums == list(range(1, max(nums)+1)),
      "hasPrologue": any(s["kind"]=="prologue" for s in seq), "hasEpilogue": any(s["kind"]=="epilogue" for s in seq),
      "unnumberedChapters": [s["label"] for s in seq if s["kind"]=="unnumbered-chapter"],
      "partHeadings": [s["label"] for s in seq if s["kind"]=="part-heading"],
      "sequence": seq,
      "published": pub,
      "sources": [
        {"what":"chapter table","url":idx[f"Book {n} Chapter Summaries"]["url"],"cached":"cache/"+idx[f"Book {n} Chapter Summaries"]["file"]},
        {"what":"chapter count cross-check: '"+cscount+"'","url":f"https://chapter-summaries.com/books/{cs}/chapters/","cached":f"cache/external/cs_{cs}.html"},
        {"what":"book page (dates, editions)","url":ent["url"],"cached":"cache/"+ent["file"]}],
    })
doc = {
 "generated": "2026-11-27",
 "series": "Dungeon Crawler Carl, by Matt Dinniman",
 "publishedBooks": 8,
 "notYetPublished": "Book 9 (working title reported as 'The Beautiful Place') has no announced release date as of Nov 2026 (web search; news coverage only, not cached). Reported to be the penultimate story, possibly split into two volumes.",
 "pickerNotes": [
   "Book 1: Chapter 1 comes BEFORE the 'Part One' heading; Part One covers ch 2-27 and Part Two ch 28-47, then an Epilogue. Picker order: 1, 2..27, 28..47, Epilogue. Part headings are not chapters.",
   "Books 1-4: numbered chapters plus an Epilogue, no prologue (wiki tables and chapter-summaries.com agree: 47, 25, 34, 34).",
   "Book 3 chapters have location subtitles in the wiki table (e.g. 'Red Line to station 83'); a SuperSummary study-guide URL mentions a 'Chapter 21-Interlude' section, but neither the wiki nor chapter-summaries.com lists an interlude. Unverified; treat as an open question.",
   "Book 5: 77 numbered chapters + Epilogue, grouped under four part headings (I. The Hunt, II. The Vengeance of the Daughter, III. The Unhinged Child, IV. The Butchering).",
   "Book 6: Prologue + 72 numbered chapters + Epilogue, three part headings.",
   "Book 7: Prologue, Epilogue, 87 numbered chapters, and 10 unnumbered named chapters (Porthus, Dante, Tipid, Everly, Christmas Morning, Milk, Volteeg, Justice Light, Several Days Earlier, Rosetta) interleaved between numbered ones, under four part headings. A picker must offer these as their own positions.",
   "Book 8: 98 numbered chapters, Epilogue, several 'Interlude' chapters (one before chapter 1, others mid-book and after the Epilogue) and section headings ('Horrible One/Two', 'Heat N of 7'). chapter-summaries.com also lists a recap section before chapter 1.",
   "Ace hardcover editions (Books 1-3 from 2024, later books after) add one part of the bonus novella 'Backstage at the Pineapple Cabaret' at the back of each book. It is outside the chapter numbering; treat it as readable only after finishing that book. Self-published ebook/audiobook editions do not have it (wiki page cached).",
   "Audiobook (narrated by Jeff Hays): no source found that documents different chapter numbering from the text; audiobook apps add opening/closing credit tracks. Unverified: if she listens, check whether her app's track numbers match chapter numbers (they may be offset by one if there is an intro track).",
   "Soundbooth Theater's full-cast 'cinematic' adaptation of Book 1 is released as episodes, not chapters; positions in this pipeline refer to the novel's chapters.",
   "Graphic novel/webtoon adaptations exist (search results) with their own numbering; not covered."
 ],
 "books": out,
}
json.dump(doc, open("books.json","w"), indent=1, ensure_ascii=False)
for b in out: print(b["number"], b["title"], b["numberedChapters"], b["numberedChaptersContiguous"], b["hasPrologue"], b["hasEpilogue"], len(b["unnumberedChapters"]), b["partHeadings"][:3], b["sources"][1]["what"])
