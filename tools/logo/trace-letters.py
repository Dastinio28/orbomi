# Traces the letters of the ORBOMI logo (tools/logo/orbomi-logo-source.webp) into one SVG path, in the pixels of that image.
# Usage: python tools/logo/trace-letters.py tools/logo/orbomi-logo-source.webp tools/logo/orbomi-letters.path   (pip install potracer)
from PIL import Image
import numpy as np, potrace, sys
im=Image.open(sys.argv[1]).convert('L')
S=4
x0,y0,x1,y1=290,420,1710,700
from PIL import ImageFilter
crop=im.crop((x0,y0,x1,y1)).resize(((x1-x0)*S,(y1-y0)*S),Image.BICUBIC).filter(ImageFilter.GaussianBlur(3))
mask=np.asarray(crop)<150
mask[:,(985-x0)*S:(1335-x0)*S]=False
pl=potrace.Bitmap(~mask).trace(turdsize=40, turnpolicy=potrace.POTRACE_TURNPOLICY_MINORITY, alphamax=0.75, opticurve=True, opttolerance=1.2)
f=lambda v:('%.1f'%v).rstrip('0').rstrip('.')
P=lambda p:(x0+p.x/S, y0+p.y/S)
d=[]
for c in pl:
    sp=P(c.start_point); d.append('M%s %s'%(f(sp[0]),f(sp[1])))
    for s in c.segments:
        if s.is_corner:
            a1=P(s.c); e=P(s.end_point); d.append('L%s %sL%s %s'%(f(a1[0]),f(a1[1]),f(e[0]),f(e[1])))
        else:
            c1=P(s.c1);c2=P(s.c2);e=P(s.end_point); d.append('C%s %s %s %s %s %s'%tuple(f(v) for v in (*c1,*c2,*e)))
    d.append('Z')
open(sys.argv[2],'w').write(''.join(d))
print(sum(len(c.segments) for c in pl),'segs',sum(1 for c in pl for q in c.segments if q.is_corner),'corners',len(pl),'curves',len(''.join(d)),'chars')
