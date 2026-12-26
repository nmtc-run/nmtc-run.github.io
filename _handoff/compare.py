# Compares two builds of the site. Run: python3 _handoff/compare.py <folder holding old/ and new/>
import re,html,collections,pathlib,sys
B=pathlib.Path(sys.argv[1])
def read(p):
    s=p.read_text(); s=re.sub(r'<!--.*?-->','',s,flags=re.S)
    m=re.search(r'<main.*?</main>',s,re.S); body=m[0] if m else s
    body=re.sub(r'<(script|style|noscript)\b.*?</\1>','',body,flags=re.S)
    t=html.unescape(re.sub(r'<[^>]+>',' ',re.sub(r'</?(b|strong|em|i|span|a)\b[^>]*>','',body)))
    links={html.unescape(x) for x in re.findall(r'<a\b[^>]*?href="([^"]*)"',body)}
    return collections.Counter(re.findall(r"[\w'’@.-]+",t.lower())),links,set(re.findall(r'\bid="([^"]+)"',body)),set(re.findall(r'<img[^>]*src="([^"]+)"|url\(\'?\s*([^\'")]+)',body))
old={p.relative_to(B/'old') for p in (B/'old').rglob('*.html')}; new={p.relative_to(B/'new') for p in (B/'new').rglob('*.html')}
print('pages gone:',sorted(map(str,old-new)),' new:',sorted(map(str,new-old)),' both:',len(old&new))
for p in sorted(old&new):
    a,b=read(B/'old'/p),read(B/'new'/p)
    w=a[0]-b[0]; l=a[1]-b[1]; i={x for x in a[2]-b[2]}
    if w or l or i: print(f'\n== {p}\n words:',dict(w.most_common(40)),'\n links:',sorted(l)[:20],'\n ids:',sorted(i)[:30])
def every(d,f): return {x for p in (B/d).rglob('*.html') for x in f(p)}
site=lambda x: (B/'new'/x.lstrip('/')).exists() or (B/'new'/(x.strip('/')+'.html')).exists() or (B/'new'/x.strip('/')/'index.html').exists()
bad=collections.defaultdict(set)
ids={}
for p in (B/'new').rglob('*.html'):
    s=p.read_text()
    for x in re.findall(r'(?:href|src)="(/[^"]*|#[^"]*)"',s):
        x=html.unescape(x); path,_,h=x.partition('#'); path=path.split('?')[0]
        if path and not site(path): bad[x].add(str(p.relative_to(B/'new')))
        if h:
            t=p if not path else next((q for q in ((B/'new'/(path.strip('/')+'.html')),(B/'new'/path.strip('/')/'index.html')) if q.exists()),None)
            if t and f'id="{h}"' not in t.read_text(): bad[x].add(str(p.relative_to(B/'new')))
print('\nbroken links in the new site:',{k:sorted(v)[:4] for k,v in bad.items()})
