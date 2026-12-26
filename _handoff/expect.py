# Works out fastest times and past races independently, to check the course pages.
# Run from the website folder: python3 _handoff/expect.py <output.json>
import json,re,sys,statistics as st
names=dict((n.strip("'\""),i) for i,n in re.findall(r'- id: (\S+)\n  name: (.*)',open('_data/courses.yml').read()))
R=[]
for s in('spring-series','fall-series'):
    for y in json.load(open(f'results/{s}/years.json')):
        for r in json.load(open(f'results/{s}/{y}.json'))['results']:
            if not r['volunteer'] and r['time']: R.append((r['course'],y,r['gender'],r['time'],r['name'],r['date'][:10]))
ck=lambda t:(lambda a:(f'{a//3600}:{a//60%60:02}' if a>=3600 else f'{a//60}')+f':{a%60:02}')(int(t//1000))
out={}
for n,i in names.items():
    x=[r for r in R if r[0]==n]; o=[]
    for g in 'WMX':
        best={}
        for r in sorted((r for r in x if r[2]==g and (n!='Spirit Mountain' or r[1]>=2026)),key=lambda r:(r[3],r[5])): best.setdefault(r[4],r)
        o+=[f'{r[4]}|{ck(r[3])}|{r[1]}' for r in list(best.values())[:10]]
    p=[]
    for d in sorted({r[5] for r in x},reverse=True):
        t=[r[3] for r in x if r[5]==d]; p.append(f'{len(t)}|{ck(min(t))}|{ck(st.median(t))}')
    out[i]=[sorted(o),p]
json.dump(out,open(sys.argv[1],'w'))
