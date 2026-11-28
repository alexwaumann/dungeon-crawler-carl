import re,sys,json,html
t=open(sys.argv[1]).read()
t=re.sub(r'<script.*?</script>|<style.*?</style>','',t,flags=re.S)
def txt(x):
    x=re.sub(r'<li[^>]*>','\n- ',x); x=re.sub(r'<br\s*/?>|</p>','\n',x)
    x=re.sub(r'<[^>]+>','',x); x=html.unescape(x); x=re.sub(r'[ \t]+',' ',x); return re.sub(r'\n\s*\n+','\n',x).strip()
parts=re.split(r'<h2[^>]*>',t)[2:]
chs=[]
for p in parts:
    m=re.match(r'(.*?)</h2>(.*)',p,re.S)
    title=txt(m.group(1)); body=m.group(2)
    secs=re.split(r'<h3[^>]*>',body)
    d={"title":title,"summary":txt(secs[0])}
    for s in secs[1:]:
        mm=re.match(r'(.*?)</h3>(.*)',s,re.S)
        d[txt(mm.group(1))]=txt(mm.group(2))
    chs.append(d)
json.dump(chs,open(sys.argv[2],"w"),indent=1,ensure_ascii=False)
print(len(chs),[c["title"] for c in chs][:3],[c["title"] for c in chs][-3:], list(chs[0].keys()))
