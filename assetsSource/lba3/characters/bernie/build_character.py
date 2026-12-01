"""Bernie: tall adult Blafard engineer, original species head and authored laboratory outfit."""
import sys,math
from pathlib import Path
source=Path(__file__).resolve().parent
sys.path.insert(0,str(source if (source/'authoring.py').exists() else source.parents[3]/'tools/lba3/blender'))
from authoring import Studio
s=Studio(Path(__file__).parent,sys.argv[sys.argv.index('--')+1])
WHITE='#d9dcd3';EDGE='#b9c4c1';TEAL='#386974';NAVY='#344450';METAL='#a7b1ae';DARK='#3b3b40'
def head_face(face,base):
    return all(base['vertices'][i][1]>1.17 for i in face) and any(base['boneIds'][i] in (4,5,6) for i in face)
def tint(index,rgb):
    if index==232:return [174,157,150]
    if index==103:return [151,128,109]
    return rgb
s.reference('Adult_Blafard_head',head_face,lambda v,b:(v[0]*.96,v[1]*1.18,v[2]*.92),tint)
s.pants(.87,0,.18,.127,NAVY);s.shoes(.127,'#4a4b4a','#252d33',1.1)
# Wannie anatomy: bare fur under the open coat, with no shirt or waistcoat.
s.loft('Bare_Wannie_torso',[(0,.77,-.015,.186,.14),(0,.94,-.015,.21,.15),(0,1.26,-.01,.245,.15),(0,1.4,-.025,.21,.125),(0,1.46,.01,.08,.07)],'#484248',18,smooth=True)
for y,width in [(1.09,.04),(1.20,.038),(1.30,.027)]:
    s.stroke('Natural_chest_fur', [(-width,y+.018,.143),(0,y,.146),(width,y+.018,.143)],.002,'#62575c')
# Open lab coat: a continuous back and side surface, deliberately open at the front.
rings=[(.59,.255,.175),(.79,.262,.188),(1.02,.268,.185),(1.29,.276,.17),(1.4,.252,.145),(1.47,.105,.085)]
vertices=[];faces=[];n=26
for y,rx,rz in rings:
    for i in range(n):
        a=.28+(math.tau-.56)*i/(n-1);vertices.append((math.sin(a)*rx,y,-.02+math.cos(a)*rz))
for r in range(len(rings)-1):
    for i in range(n-1):faces.append((r*n+i,r*n+i+1,(r+1)*n+i+1,(r+1)*n+i))
s.mesh('Lab_coat_open_panels',vertices,faces,WHITE,smooth=True)
for sign in [-1,1]:
    s.loft('Lab_coat_sleeve',[(sign*.23,1.368,-.03,.088,.087),(sign*.28,1.26,-.02,.08,.081),(sign*.305,1.11,-.01,.071,.073),(sign*.304,.975,.015,.063,.06)],WHITE,14,smooth=True)
    s.loft('Lab_coat_cuff',[(sign*.304,.945,.015,.065,.063),(sign*.304,.994,.015,.065,.063)],EDGE,14)
    s.hand(sign,.905,.306,.02,DARK,.055)
    s.mesh('Notched_white_lapel',[(sign*.06,1.458,.064),(sign*.16,1.365,.125),(sign*.112,1.25,.159),(sign*.075,1.315,.166)],[(0,1,2,3)],'#eef0e7')
    s.mesh('Lab_coat_lower_pocket',[(sign*.11,.83,.167),(sign*.22,.83,.117),(sign*.22,1.005,.117),(sign*.11,1.005,.167)],[(0,1,2,3)],'#c9d1cc')
    s.stroke('Pocket_welt',[(sign*.11,1.005,.172),(sign*.16,1.008,.157),(sign*.22,1.005,.126)],.0025,EDGE)
    s.stroke('Coat_front_edge',[(sign*.074,.59,.151),(sign*.076,.79,.169),(sign*.077,1.02,.166),(sign*.08,1.26,.147)],.002,EDGE)
for y in [.91,1.075,1.21]:s.ellipsoid('Coat_button',(.096,y,.165),(.007,.007,.004),METAL)
# Graphite notebook and two capped instruments in a breast pocket.
s.box('Breast_notebook',(-.174,1.261,.117),(.082,.135,.018),NAVY,.005)
s.mesh('Breast_pocket', [(-.22,1.17,.116),(-.12,1.17,.163),(-.12,1.285,.163),(-.22,1.285,.116)],[(0,1,2,3)],WHITE)
for x,col in [(-.19,'#e1b55d'),(-.166,'#6a979c')]:
    s.stroke('Technical_pen',[(x,1.25,.161),(x,1.35,.155)],.004,col)
s.box('Engineer_ID_badge',(.17,1.293,.132),(.072,.045,.012),'#cdd7cf',.004)
s.stroke('Badge_teal_band',[(.141,1.295,.14),(.199,1.295,.14)],.004,TEAL)
# Round safety frames follow the Blafard's actual forward-set eyes.
for sign in [-1,1]:
    s.hoop('Round_engineer_glasses',(sign*.053,1.622,.398),.045,.034,METAL,.0035)
    s.stroke('Glasses_arm',[(sign*.097,1.623,.394),(sign*.137,1.613,.30),(sign*.13,1.58,.12)],.0028,DARK)
s.stroke('Glasses_bridge',[(-.012,1.626,.399),(0,1.632,.403),(.012,1.626,.399)],.0035,METAL)
# A small caliper tucked at the belt reinforces engineering without a floating prop.
s.stroke('Folded_caliper',[(.23,.93,.151),(.23,.76,.158),(.25,.76,.16)],.006,METAL)
s.stroke('Caliper_jaw',[(.204,.9,.158),(.25,.9,.158),(.25,.92,.158)],.003,METAL)
s.finish(['tall adult silhouette','open scientist lab coat','bare Wannie torso with natural fur','round safety glasses','pockets and instruments','trousers and work shoes'])
