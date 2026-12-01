"""Zimer: restrained Sup antagonist; authored charcoal formal coat, shirt and polished shoes."""
import sys,math
from pathlib import Path
source=Path(__file__).resolve().parent
sys.path.insert(0,str(source if (source/'authoring.py').exists() else source.parents[3]/'tools/lba3/blender'))
from authoring import Studio
s=Studio(Path(__file__).parent,sys.argv[sys.argv.index('--')+1])
COAT='#293139';EDGE='#41474e';PLUM='#403b48';SHIRT='#bfbdb1';WINE='#743c48';SKIN='#aaa49b';METAL='#a8aaa3'
def tint(index,rgb):
    return {32:[170,164,155],29:[148,142,135],28:[132,127,121],73:[105,32,39]}.get(index,rgb)
s.reference('Sup_angular_head_and_pointed_ears',lambda f,b:all(b['boneIds'][i] in {6,19,20} for i in f),lambda v,b:(v[0]*.98,v[1]*1.07,v[2]),tint)
s.pants(.79,0,.153,.093,'#343a42');s.shoes(.093,'#262b30','#151d23',.94)
# The upper coat has a real V opening. Only the visible shirt insert remains,
# avoiding hidden torso or trouser volumes protruding through the tailoring.
lower=[(0,.514,-.02,.219,.177),(0,.69,-.02,.214,.175),(0,.87,-.02,.179,.161),(0,1.04,-.02,.191,.165)]
upper=[(1.04,.191,.165,-.02,0),(1.16,.215,.166,-.026,.25),
       (1.235,.218,.158,-.035,.35),(1.267,.183,.139,-.05,.39),(1.294,.087,.082,-.088,.42)]
v=[];f=[];cols=33
coat_rings=[(y,rx,rz,z,0) for _,y,z,rx,rz in lower[:-1]]+upper
for y,rx,rz,z,gap in coat_rings:
    for i in range(cols):
        a=gap+(math.tau-2*gap)*i/(cols-1);v.append((rx*math.sin(a),y,z+rz*math.cos(a)))
for row in range(len(coat_rings)-1):
    for col in range(cols-1):
        a=row*cols+col;f.append((a,a+1,a+cols+1,a+cols))
f.append(tuple(reversed(range(cols-1))))
s.mesh('Continuous_tailored_V_opening_coat',v,f,COAT,smooth=True)
v=[];f=[];cols=9
for y,rx,rz,z,gap in upper:
    for i in range(cols):
        a=-gap+2*gap*i/(cols-1);v.append((rx*math.sin(a),y,z+rz*math.cos(a)-.002))
for row in range(len(upper)-1):
    for col in range(cols-1):
        a=row*cols+col;f.append((a,a+1,a+cols+1,a+cols))
s.mesh('Cream_shirt_inset',v,f,SHIRT,smooth=True)

def section(y):
    rings=[(y,rx,rz,z,0) for _,y,z,rx,rz in lower[:-1]]+upper
    # All entries are y, half width, half depth, forward offset, opening angle.
    for a,b in zip(rings,rings[1:]):
        if a[0]<=y<=b[0]:
            t=(y-a[0])/(b[0]-a[0]);return [a[i]+t*(b[i]-a[i]) for i in range(1,5)]
    return rings[-1][1:]
def front(x,y,offset=.005):
    rx,rz,z,_=section(y);return z+rz*math.sqrt(max(0,1-(x/rx)**2))+offset
def on_front(points,offset=.005):return [(x,y,front(x,y,offset)) for x,y in points]
tie=[]
for y,width in [(1.268,.014),(1.245,.020),(1.235,.016),(1.20,.015),(1.16,.013),(1.12,.012),(1.10,.011),(1.075,0)]:
    tie.extend(on_front([(-width,y),(width,y)],.008))
s.mesh('Wine_slim_tie',tie,[(i,i+1,i+3,i+2) for i in range(0,len(tie)-2,2)],WINE)
for sign in [-1,1]:
    s.loft('Tailored_coat_sleeve',[(sign*.192,1.229,-.065,.075,.078),(sign*.232,1.13,-.06,.07,.075),
        (sign*.255,.95,-.05,.059,.066),(sign*.257,.739,-.035,.052,.057),(sign*.25,.642,-.024,.049,.052)],COAT,14,smooth=True)
    s.loft('Shirt_wrist_cuff',[(sign*.25,.622,-.024,.05,.053),(sign*.25,.648,-.024,.05,.053)],SHIRT,12)
    s.hand(sign,.587,.25,-.015,SKIN,.048)
    v=[]
    for y,band in [(1.287,.022),(1.252,.049),(1.218,.025),(1.199,.049),(1.12,.03),(1.052,.001)]:
        rx,rz,z,gap=section(y);inner=rx*math.sin(gap)+.001
        for x in [inner,min(rx*.97,inner+band)]:v.append((sign*x,y,front(x,y,.008)))
    s.mesh('Notched_coat_lapel',v,[(i,i+1,i+3,i+2) for i in range(0,len(v)-2,2)],EDGE)
    s.stroke('Coat_cuff_seam',[(sign*.216,.678,.021),(sign*.253,.67,.033),(sign*.289,.678,.018)],.0015,EDGE)
    s.stroke('Welt_pocket',on_front([(sign*.10,.877),(sign*.17,.89)]),.003,EDGE)
    s.stroke('Polished_shoe_vamp',[(sign*.093-.035,.073,.087),(sign*.093,.077,.098),(sign*.093+.035,.073,.087)],.0015,'#59606a')
for y in [1.015,.919,.823]:s.ellipsoid('Covered_coat_button',(.032,y,front(.032,y)),(.006,.006,.003),METAL)
s.stroke('Coat_center_seam',on_front([(0,.516),(0,.69),(0,.84)]),.0012,'#171f28')
s.stroke('Single_breast_welt',on_front([(-.16,1.152),(-.109,1.158)]),.002,EDGE)
# One small silver insignia, no excessive armour, spikes or glowing decoration.
s.mesh('Silver_lapel_pin',on_front([(-.103,1.229),(-.096,1.223),(-.103,1.209),(-.110,1.218)],.014),[(0,1,2,3)],METAL)
s.loft('High_back_collar',[(0,1.263,-.105,.09,.079),(0,1.312,-.115,.082,.065)],PLUM,18,caps=False)
s.finish(['new restrained charcoal formal coat','notched lapels','slim wine tie','silver insignia','tailored trousers','formal shoes'])
