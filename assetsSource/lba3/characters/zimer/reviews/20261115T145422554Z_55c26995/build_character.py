"""Zimer: restrained Sup antagonist; authored charcoal formal coat, shirt and polished shoes."""
import sys,math
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[4]/'tools/lba3/blender'))
from authoring import Studio
s=Studio(Path(__file__).parent,sys.argv[sys.argv.index('--')+1])
COAT='#293139';EDGE='#41474e';PLUM='#403b48';SHIRT='#bfbdb1';WINE='#743c48';SKIN='#aaa49b';METAL='#a8aaa3'
def tint(index,rgb):
    return {32:[170,164,155],29:[148,142,135],28:[132,127,121],73:[105,32,39]}.get(index,rgb)
s.reference('Sup_angular_head_and_pointed_ears',lambda f,b:all(b['boneIds'][i] in {6,19,20} for i in f),lambda v,b:(v[0]*.98,v[1]*1.07,v[2]),tint)
s.pants(.79,0,.153,.093,'#343a42');s.shoes(.093,'#262b30','#151d23',.94)
s.loft('Formal_shirt',[(0,.78,-.05,.15,.12),(0,1.12,-.055,.20,.15),(0,1.257,-.07,.20,.135),(0,1.305,-.09,.064,.063)],SHIRT,16,smooth=True)
s.loft('Tailored_long_coat',[(0,.514,-.054,.219,.159),(0,.69,-.054,.214,.157),(0,.87,-.055,.179,.142),
    (0,1.07,-.055,.191,.143),(0,1.235,-.06,.218,.148),(0,1.267,-.075,.183,.125),(0,1.285,-.095,.082,.073)],COAT,20,smooth=True)
# A narrow light shirt opening framed by asymmetrical notched lapels.
s.mesh('Shirt_front_opening',[(-.061,1.28,.035),(.061,1.28,.035),(.025,1.064,.095),(-.025,1.064,.095)],[(0,1,2,3)],SHIRT)
s.mesh('Wine_slim_tie',[(-.019,1.258,.047),(.019,1.258,.047),(.025,1.223,.062),(.012,1.061,.103),(0,1.039,.108),(-.016,1.066,.103),(-.025,1.223,.062)],[(0,1,2,3,4,5,6)],WINE)
for sign in [-1,1]:
    s.loft('Tailored_coat_sleeve',[(sign*.192,1.229,-.065,.075,.078),(sign*.232,1.13,-.06,.07,.075),
        (sign*.255,.95,-.05,.059,.066),(sign*.257,.739,-.035,.052,.057),(sign*.25,.642,-.024,.049,.052)],COAT,14,smooth=True)
    s.loft('Shirt_wrist_cuff',[(sign*.25,.622,-.024,.05,.053),(sign*.25,.648,-.024,.05,.053)],SHIRT,12)
    s.hand(sign,.587,.25,-.015,SKIN,.048)
    s.mesh('Notched_coat_lapel',[(sign*.06,1.289,.029),(sign*.126,1.257,.052),(sign*.092,1.194,.095),
        (sign*.123,1.176,.079),(sign*.045,1.046,.1)],[(0,1,2,3,4)],EDGE)
    s.stroke('Coat_cuff_seam',[(sign*.216,.678,.021),(sign*.253,.67,.033),(sign*.289,.678,.018)],.0015,EDGE)
    s.stroke('Welt_pocket',[(sign*.10,.877,.073),(sign*.17,.89,.042)],.003,EDGE)
    s.stroke('Polished_shoe_vamp',[(sign*.093-.035,.073,.087),(sign*.093,.077,.098),(sign*.093+.035,.073,.087)],.0015,'#59606a')
for y in [1.015,.919,.823]:s.ellipsoid('Covered_coat_button',(.032,y,.091),(.006,.006,.003),METAL)
s.stroke('Coat_center_seam',[(0,.516,.11),(0,.69,.108),(0,.84,.093)],.0012,'#171f28')
s.stroke('Single_breast_welt',[(-.146,1.152,.047),(-.091,1.158,.074)],.002,EDGE)
# One small silver insignia, no excessive armour, spikes or glowing decoration.
s.mesh('Silver_lapel_pin',[(-.095,1.229,.081),(-.086,1.223,.09),(-.095,1.209,.086),(-.104,1.218,.081)],[(0,1,2,3)],METAL)
s.loft('High_back_collar',[(0,1.263,-.105,.09,.079),(0,1.312,-.115,.082,.065)],PLUM,18,caps=False)
s.finish(['new restrained charcoal formal coat','notched lapels','slim wine tie','silver insignia','tailored trousers','formal shoes'])
