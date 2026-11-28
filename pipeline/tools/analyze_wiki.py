import json,re,sys
idx=json.load(open("cache/index.json"))
def canon(t):
    e=idx.get(t) or idx.get(t[0].upper()+t[1:]); return e["title"] if e else t
def chkey(c):
    c=c.strip().lower()
    if c in("prologue","pro"): return -1
    if c in("epilogue","epi"): return 999
    try: return int(c)
    except: return None
# chapter summary first mention
summ={}
for b in (1,2,3):
    t=open(f"cache/Book_{b}_Chapter_Summaries.wikitext").read()
    for row in re.split(r"\n\|-\n",t):
        m=re.match(r"\|'''([^']+)'''",row.strip())
        if not m: continue
        ch=m.group(1)
        if chkey(ch) is None: continue
        for l in re.findall(r"\[\[([^\]|#]+)",row):
            l=l.strip()
            if l.startswith(":"): continue
            c=canon(l[0].upper()+l[1:])
            summ.setdefault(c,(b,ch))
out={}
seen=set()
for t,e in idx.items():
    if e.get("redirectFrom") : continue
    txt=open("cache/"+e["file"]).read()
    fa=re.findall(r"\|\s*first_appearance\s*=\s*([^\n|]*)",txt,re.I)
    fa=[x.strip() for x in fa if x.strip()]
    cites=[(int(a),b.strip()) for a,b in re.findall(r"\{\{cite\|(\d+)\|([^}|]*)",txt) if b.strip()]
    cites2=[(a,chkey(b),b) for a,b in cites if chkey(b) is not None]
    mc=min(cites2,key=lambda x:(x[0],x[1])) if cites2 else None
    ctx=""
    if mc:
        i=txt.find("{{cite|%d|%s"%(mc[0],mc[2]))
        ctx=re.sub(r"\s+"," ",txt[max(0,i-220):i])[-220:]
    out[t]={"fa":fa,"minCite":(mc[0],mc[2]) if mc else None,"minCiteCtx":ctx,"summary":summ.get(t),"spoilH":re.findall(r"SpoilH\s*\|\s*(\d+)",txt),"url":e["url"],"file":e["file"]}
json.dump(out,open(sys.argv[1],"w"),indent=1,ensure_ascii=False)
