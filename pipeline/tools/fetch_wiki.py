# usage: fetch.py CACHE_DIR title1 title2 ... (or @file with one title per line)
import json, time, urllib.request, urllib.parse, sys, os, re, datetime
UA="fan-companion-research/0.1 (personal non-commercial)"
API="https://dungeon-crawler-carl.fandom.com/api.php"
cache=sys.argv[1]; titles=[]
for a in sys.argv[2:]:
    if a.startswith("@"): titles+= [l.strip() for l in open(a[1:]) if l.strip()]
    else: titles.append(a)
idxp=os.path.join(cache,"index.json")
idx=json.load(open(idxp)) if os.path.exists(idxp) else {}
todo=[t for t in titles if t not in idx]
def fname(t): return re.sub(r'[^A-Za-z0-9._-]+','_',t).strip('_')[:120]+".wikitext"
def get(params):
    params["format"]="json"; params["formatversion"]="2"
    req=urllib.request.Request(API+"?"+urllib.parse.urlencode(params),headers={"User-Agent":UA})
    return json.load(urllib.request.urlopen(req,timeout=60))
for i in range(0,len(todo),20):
    chunk=todo[i:i+20]
    d=get({"action":"query","prop":"revisions","rvprop":"content|timestamp|ids","rvslots":"main","titles":"|".join(chunk),"redirects":"1"})
    q=d["query"]; redir={r["from"]:r["to"] for r in q.get("redirects",[])}
    norm={n["from"]:n["to"] for n in q.get("normalized",[])}
    pages={p["title"]:p for p in q["pages"]}
    for t in chunk:
        tt=norm.get(t,t); tt=redir.get(tt,tt)
        p=pages.get(tt)
        if not p or p.get("missing"):
            print("MISSING",t); continue
        rev=p["revisions"][0]; txt=rev["slots"]["main"]["content"]
        fn=fname(p["title"])
        open(os.path.join(cache,fn),"w").write(txt)
        url="https://dungeon-crawler-carl.fandom.com/wiki/"+urllib.parse.quote(p["title"].replace(" ","_"))
        entry={"title":p["title"],"file":fn,"url":url,"revid":rev["revid"],"revTimestamp":rev["timestamp"],"fetched":datetime.datetime.now(datetime.UTC).isoformat(),"bytes":len(txt)}
        idx[p["title"]]=entry
        if t!=p["title"]: idx[t]=dict(entry,redirectFrom=t)
    json.dump(idx,open(idxp,"w"),indent=1,sort_keys=True)
    print("fetched",len(chunk)); time.sleep(1.5)
