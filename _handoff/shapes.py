# Writes _data/shapes/*.yml from the course routes. Run: python3 _handoff/shapes.py
import time,json,math,re,sys,urllib.request,urllib.parse,pathlib
from concurrent.futures import ThreadPoolExecutor
HERE=pathlib.Path(__file__).resolve().parent; SITE=HERE.parent
U='https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/getSamples'
def lines(p):
    t=p.read_text(); out=[]
    for seg in re.findall(r'<trkseg>(.*?)</trkseg>',t,re.S):
        out.append([(float(a),float(b),float(e) if e else None) for a,b,e in re.findall(r'<trkpt lat="([^"]+)" lon="([^"]+)"\s*(?:/>|>(?:\s*<ele>([^<]+)</ele>)?)',seg)])
    return [l for l in out if len(l)>1]
def dist(a,b):
    r=math.pi/180; x=(b[1]-a[1])*r*math.cos((a[0]+b[0])/2*r); y=(b[0]-a[0])*r
    return math.hypot(x,y)*6371000
def rdp(P,e):
    if len(P)<3: return P
    a,b=P[0],P[-1]; L=math.hypot(b[0]-a[0],b[1]-a[1]); m,i=0,0
    for k in range(1,len(P)-1):
        p=P[k]
        d=abs((b[0]-a[0])*(a[1]-p[1])-(a[0]-p[0])*(b[1]-a[1]))/L if L>1e-9 else math.hypot(p[0]-a[0],p[1]-a[1])
        if d>m: m,i=d,k
    if m<=e: return [a,b]
    return rdp(P[:i+1],e)[:-1]+rdp(P[i:],e)
def tile(ls):
    k=math.cos(math.radians(ls[0][0][0])); Q=[[(p[1]*k,-p[0]) for p in l] for l in ls]
    X=[x for l in Q for x,_ in l]; Y=[y for l in Q for _,y in l]
    s=72/max(max(X)-min(X),max(Y)-min(Y)); cx,cy=(max(X)+min(X))/2,(max(Y)+min(Y))/2
    return ''.join('M'+' '.join(f'{x:.0f},{y:.0f}' for x,y in rdp([(50+(x-cx)*s,50+(y-cy)*s) for x,y in l],1.3)) for l in Q)
def short(ls):
    # Within about 12 meters of the route, as lat,lon pairs
    k=math.cos(math.radians(ls[0][0][0])); out=[]
    for l in ls:
        Q=rdp([(p[1]*k,p[0]) for p in l],.00011); out.append(' '.join(f'{y:.5f},{x/k:.5f}' for x,y in Q))
    return ' / '.join(out)
def even(ls,n):
    P=[];d=0
    for l in ls:
        for i,p in enumerate(l):
            if i: d+=dist(l[i-1],p)
            P.append((d,p))
    out=[];j=0
    for i in range(n):
        t=d*i/(n-1)
        while j<len(P)-2 and P[j+1][0]<t: j+=1
        (da,a),(db,b)=P[j],P[j+1]; f=(t-da)/(db-da) if db>da else 0
        out.append((a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,None if a[2] is None else a[2]+(b[2]-a[2])*f))
    return out,d
def usgs(P):
    g=json.dumps({"points":[[round(p[1],6),round(p[0],6)] for p in P],"spatialReference":{"wkid":4326}})
    r=json.load(urllib.request.urlopen(urllib.request.Request(U,data=urllib.parse.urlencode({'geometry':g,'geometryType':'esriGeometryMultipoint','returnFirstValueOnly':'true','f':'json'}).encode()),timeout=50))
    v={s['locationId']:float(s['value']) for s in r['samples']}
    return [v[i] for i in range(len(P))]
def do(a):
    id,p,n=a; ls=lines(p); P,d=even(ls,n)
    c=HERE/'elevations'/f'ele-{id}.json'
    if P[0][2] is not None: e=[q[2] for q in P]
    elif c.exists(): e=json.loads(c.read_text())
    else:
        for t in range(5):
            try: e=usgs(P); break
            except Exception as x:
                if t==4: raise
                time.sleep(2+2*t)
        c.write_text(json.dumps(e))
    return id,ls,d,e
jobs=[(p.stem,p,61) for p in sorted((SITE/'assets/routes').glob('*.gpx'))]+[(r,SITE/f'assets/races/{r}.gpx',n) for r,n in(('curnow',181),('voyageur',241))]
c=(SITE/'_data/courses.yml').read_text()
km=dict((i,float(k)) for i,k in re.findall(r'- id: (\S+)\n(?:  .*\n)*?  distance_km: ([\d.]+)',c))
res={}
with ThreadPoolExecutor(3) as x:
    for id,ls,d,e in x.map(do,jobs):
        res[id]={'line':short(ls),'lines':len(ls),'km':d/1000,'ele':e,'tile':tile(ls)}
        print(f"{id:24} lines {len(ls)} route {d/1000:6.2f} km listed {km.get(id)} low {min(e)*3.28084:5.0f} high {max(e)*3.28084:5.0f} ft")

F=3.28084; out=SITE/'_data/shapes'; out.mkdir(exist_ok=True)
for id,r in res.items():
    e=r['ele']; lo,hi=min(e),max(e); n=len(e)
    if id in('curnow','voyageur'): y=lambda v:94-(v-lo)/(hi-lo)*88; w=1200; h=100
    else: y=lambda v:54-(v-lo)*F/430*50; w=300; h=60
    draw=lambda y,w,h: f'M0,{h} '+' '.join(f'{i*w/(n-1):.0f},{y(v):.1f}'.replace('.0 ',' ') for i,v in enumerate(e))+f' {w},{h}z'
    course=id not in('curnow','voyageur')
    note=f"""# ridge is its elevation, {w} by {h}, to the same scale as every other course.
# cover is the same, 1200 by 100, to its own scale. low and high are in feet.""" if course else f"# ridge is its elevation, {w} by {h}. low and high are in feet."
    cover='cover: '+draw(lambda v:92-(v-lo)/max(hi-lo,60)*84,1200,100)+'\n' if course else ''
    (out/f'{id}.yml').write_text(f"""# Drawn from the course's route. tile is the route on its 100 by 100 tile.
# line is the route for the home page's map: its latitudes and longitudes.
{note}
tile: {r['tile']}
line: {r['line']}
ridge: {draw(y,w,h)}
{cover}low: {round(lo*F)}
high: {round(hi*F)}
""")
