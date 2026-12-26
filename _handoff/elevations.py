# Looks up the elevations behind the topo maps, from the USGS. Run:
#   python3 _handoff/elevations.py <folder>          every map
#   python3 _handoff/elevations.py <folder> hartley  one course's
# Each map's grid is saved in <folder>, and looked up only once. topo.py then
# draws them. The grids are evenly spaced on a web map (Mercator).
# Needs numpy and Pillow.
import io,json,math,pathlib,re,sys,time,urllib.parse,urllib.request
import numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
SITE=pathlib.Path(__file__).resolve().parent.parent
U='https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?'
X=lambda lon:(lon+180)/360
Y=lambda lat:(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2
LON=lambda x:x*360-180
LAT=lambda y:math.degrees(math.atan(math.sinh(math.pi*(1-2*y))))
def boxes():
    # The whole area, coarsely, then the middle, then the harbor's shoreline
    out={'region':(X(-93.30),X(-91.30),Y(47.16),Y(46.36),1000),'middle':(X(-92.60),X(-91.88),Y(46.91),Y(46.60),700),'harbor':(X(-92.149),X(-91.961),Y(46.799),Y(46.666),360)}
    for p in sorted((SITE/'assets/routes').glob('*.gpx')):
        q=[(X(float(b)),Y(float(a))) for a,b in re.findall(r'<trkpt lat="([^"]+)" lon="([^"]+)"',p.read_text())]
        x0,x1=min(a for a,_ in q),max(a for a,_ in q); y0,y1=min(b for _,b in q),max(b for _,b in q)
        # Wide enough that a course beside its title still has hills around it
        s=max(y1-y0,(x1-x0)/1.4); cx,cy=(x0+x1)/2,(y0+y1)/2
        out[p.stem]=(cx-3.6*s,cx+2.4*s,cy-1.25*s,cy+1.25*s,360)
    return out
def look(name,x0,x1,y0,y1,nx):
    ny=round((nx-1)*(y1-y0)/(x1-x0))+1; step=(x1-x0)/(nx-1); y1=y0+step*(ny-1)
    # The service's map is in meters, and its squares are centered on the points
    m=lambda a:(a-.5)*2*20037508.342789; h=step/2
    q=urllib.parse.urlencode(dict(bbox=f'{m(x0-h)},{-m(y1+h)},{m(x1+h)},{-m(y0-h)}',bboxSR=3857,imageSR=3857,size=f'{nx},{ny}',
        format='tiff',pixelType='F32',interpolation='RSP_BilinearInterpolation',f='image'))
    for t in range(5):
        try:
            v=np.array(Image.open(io.BytesIO(urllib.request.urlopen(U+q,timeout=70).read()))).astype(float)
            assert v.shape==(ny,nx),v.shape
            return dict(x0=x0,x1=x1,y0=y0,y1=y1,nx=nx,ny=ny,v=[round(a,1) if 0<a<900 else None for a in v.ravel().tolist()])
        except Exception as x: print(name,repr(x)[:150],flush=True); time.sleep(3+4*t)
if __name__=='__main__':
    out=pathlib.Path(sys.argv[1]); only=sys.argv[2:]; t0=time.time()
    todo={n:b for n,b in boxes().items() if (not only or n in only) and not (out/f'{n}.json').exists()}
    def save(n):
        r=look(n,*todo[n])
        if not r: return print(n,'failed: run this again',flush=True)
        (out/f'{n}.json').write_text(json.dumps(r)); g=[a for a in r['v'] if a is not None]
        print(f"{n} {r['nx']} by {r['ny']}, empty {r['v'].count(None)}, {min(g)} to {max(g)} m, {time.time()-t0:.0f} s",flush=True)
    with ThreadPoolExecutor(3) as pool: list(pool.map(save,todo))
