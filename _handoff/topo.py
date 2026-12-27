# Draws the topo maps in assets/topo from the elevations that elevations.py
# saved. Needs numpy and scipy. Run: python3 _handoff/topo.py <folder>
#   region.json      the whole area, out to the edges of a wide screen
#   {course}.json    the hills around one course, for a close look
#   band.svg         the strip of map behind the title of a page without one
# In the .json files, x, y, and s place the drawing on a web map, and each line
# is its first point, followed by the steps to the rest.
import json,math,pathlib,sys
import numpy as np
from scipy.ndimage import zoom,gaussian_filter,map_coordinates
sys.setrecursionlimit(20000)
SITE=pathlib.Path(__file__).resolve().parent.parent; OUT=SITE/'assets/topo'; OUT.mkdir(exist_ok=True)
SRC=pathlib.Path(sys.argv[1]); LAKE=184.6  # Lake Superior, in meters, and a bit
def grid(name):
    g=json.loads((SRC/f'{name}.json').read_text()); A=np.array([LAKE-1 if v is None else v for v in g['v']],float).reshape(g['ny'],g['nx']); return g,A
def contour(B,l):
    """The lines at a height, in the grid's own steps."""
    ip=lambda a,b,va,vb:(round(a[0]+(b[0]-a[0])*(l-va)/(vb-va),3),round(a[1]+(b[1]-a[1])*(l-va)/(vb-va),3))
    H=B>=l; mix=H[:-1,:-1].astype(int)+H[:-1,1:]+H[1:,1:]+H[1:,:-1]; S=[]
    for j,i in zip(*np.where((mix>0)&(mix<4))):
        c=[(i,j),(i+1,j),(i+1,j+1),(i,j+1)]; v=[B[y,x] for x,y in c]; e=[]
        for k in range(4):
            m=(k+1)%4
            if (v[k]>=l)!=(v[m]>=l): e.append(ip(c[k],c[m],v[k],v[m]) if c[k]<c[m] else ip(c[m],c[k],v[m],v[k]))
        for k in range(0,len(e),2): S.append((e[k],e[k+1]))
    adj={}
    for n,(a,b) in enumerate(S): adj.setdefault(a,[]).append(n); adj.setdefault(b,[]).append(n)
    used=set(); out=[]
    for n in range(len(S)):
        if n in used: continue
        used.add(n); right=list(S[n]); left=[]
        for P,start in((right,S[n][1]),(left,S[n][0])):
            p=start
            while True:
                k=next((q for q in adj[p] if q not in used),None)
                if k is None: break
                used.add(k); p=S[k][1] if S[k][0]==p else S[k][0]; P.append(p)
        out.append(left[::-1]+right)
    return out
def rdp(P,e):
    if len(P)<3: return P
    a,b=P[0],P[-1]; L=math.hypot(b[0]-a[0],b[1]-a[1]); m,i=0,0
    for k in range(1,len(P)-1):
        p=P[k]; d=abs((b[0]-a[0])*(a[1]-p[1])-(a[0]-p[0])*(b[1]-a[1]))/L if L>1e-9 else math.hypot(p[0]-a[0],p[1]-a[1])
        if d>m: m,i=d,k
    return [a,b] if m<=e else rdp(P[:i+1],e)[:-1]+rdp(P[i:],e)
length=lambda P:sum(math.dist(a,b) for a,b in zip(P,P[1:]))
def steps(P):
    Q=[(round(x),round(y)) for x,y in P]; out=[*Q[0]]
    for a,b in zip(Q,Q[1:]):
        if a!=b: out+=[b[0]-a[0],b[1]-a[1]]
    return out
def lines(B,levels,W,short,e):
    k=W/(B.shape[1]-1); return [rdp([(x*k,y*k) for x,y in P],e) for l in levels for P in contour(B,l) if length(P)*k>short]
def water(raw,W,small,e):
    # A dry edge all around, so that every shape closes
    k=W/(raw.shape[1]-1); pad=np.pad(raw,1,constant_values=LAKE+60)
    return [rdp([((x-1)*k,(y-1)*k) for x,y in P],e) for P in contour(pad,LAKE) if length(P)*k>small]
def save(name,g,W,wet,hills):
    s=(g['x1']-g['x0'])/W; f=OUT/f'{name}.json'
    f.write_text(json.dumps({'x':g['x0'],'y':g['y0'],'s':s,'w':W,'h':round((g['y1']-g['y0'])/s),'water':[steps(P) for P in wet],'lines':[steps(P) for P in hills]},separators=(',',':')))
    print(f'{name:24}{len(wet):4} water {len(hills):5} lines {f.stat().st_size//1024:5} KB',flush=True)
def region():
    # Finer grids replace the middle, and then the harbor
    g,A=grid('region'); W=8000; raw=zoom(A,4000/A.shape[1],order=1); ny,nx=raw.shape; jj,ii=np.mgrid[0:ny,0:nx]
    x=g['x0']+(g['x1']-g['x0'])*ii/(nx-1); y=g['y0']+(g['y1']-g['y0'])*jj/(ny-1)
    for h,F in(grid('middle'),grid('harbor')):
        m=(x>h['x0'])&(x<h['x1'])&(y>h['y0'])&(y<h['y1'])
        raw[m]=map_coordinates(F,[(y[m]-h['y0'])/(h['y1']-h['y0'])*(h['ny']-1),(x[m]-h['x0'])/(h['x1']-h['x0'])*(h['nx']-1)],order=1)
    hills=lines(gaussian_filter(raw,6.4)[::4,::4],range(200,640,20),W,320,4)
    wet=water(gaussian_filter(raw,.7),W,240,1.2); save('region',g,W,wet,hills)
    # The strip: Duluth's hillside, with the harbor at its right edge
    X=lambda lon:((lon+180)/360-g['x0'])/(g['x1']-g['x0'])*W
    Y=lambda lat:((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2-g['y0'])/(g['x1']-g['x0'])*W
    x0,x1,y0=X(-92.70),X(-92.03),Y(46.80); w=x1-x0; tall=w/4.4
    near=lambda P:max(p[0] for p in P)>x0 and min(p[0] for p in P)<x1 and max(p[1] for p in P)>y0 and min(p[1] for p in P)<y0+tall
    k=1600/w; d=lambda L:''.join('M'+' '.join(f'{(a-x0)*k:.0f},{(b-y0)*k:.0f}' for a,b in P) for P in L if near(P))
    (OUT/'band.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 {tall*k:.0f}"><path fill="#c9dce2" fill-rule="evenodd" d="{d(wet)}"/><path fill="none" stroke="#d6d7ce" stroke-width="1.6" d="{d(hills)}"/></svg>\n')
def course(name):
    g,A=grid(name); W=4000; B=gaussian_filter(A,1.5)
    by=5 if A.max()-max(A.min(),LAKE)<150 else 10; low=math.ceil((LAKE+2)/by)*by
    save(name,g,W,water(gaussian_filter(A,.8),W,90,2),lines(B,range(low,int(A.max())+1,by),W,130,3))
if __name__=='__main__':
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(4) as pool:
        jobs=[pool.submit(region)]+[pool.submit(course,p.stem) for p in sorted((SITE/'assets/routes').glob('*.gpx'))]
        for j in jobs: j.result()
