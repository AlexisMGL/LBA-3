"""Wilo: adolescent Grobo; original ears/trunk/face, new casual outfit and backpack."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[4]/'tools/lba3/blender'))
from authoring import Studio
s=Studio(Path(__file__).parent,sys.argv[sys.argv.index('--')+1])
SKIN='#78899f';GREEN='#497c70';DARK_GREEN='#345b55';CREAM='#ded9bf';DENIM='#34485b';ORANGE='#c18b50'
head_bones={4,14,15,16,17,18,19,20}
def transform(v,b):
    x=(v[0])*.78;y=(v[1]-1.066)*.78+1.21;z=(v[2]+.021)*.78+.015
    if b in {17,18,19,20}:x*=.88
    return (x,y,z)
def tint(index,rgb):
    if index==63:return [235,235,217]
    if index==80:return [32,42,54]
    if index==160:return [84,99,120]
    if max(rgb)<130:return [118,133,156]
    return rgb
s.reference('Young_Grobo_head_trunk_ears',lambda f,b:all(b['boneIds'][i] in head_bones for i in f),transform,tint)
s.pants(.595,0,.24,.15,DENIM);s.shoes(.15,CREAM,'#293a45',1.25)
s.loft('Cotton_T_shirt',[(0,.54,.025,.252,.207),(0,.71,.023,.273,.23),(0,.96,.018,.275,.216),(0,1.075,.018,.22,.17),(0,1.12,.022,.11,.09)],CREAM,20,smooth=True)
# Open overshirt: each panel is cut to follow the wide Grobo torso.
for sign in [-1,1]:
    v=[(sign*.055,.565,.241),(sign*.22,.565,.165),(sign*.279,.75,.117),(sign*.278,.99,.089),(sign*.18,1.095,.15),(sign*.07,1.075,.207),
       (sign*.06,.82,.253),(sign*.226,.82,.166)]
    s.mesh('Green_overshirt_front',v,[(0,1,7,6),(6,7,2,3,4,5)],GREEN,smooth=True)
    s.loft('Overshirt_short_sleeve',[(sign*.24,1.029,.025,.099,.105),(sign*.296,.955,.035,.091,.099),(sign*.316,.875,.045,.083,.088)],GREEN,14,smooth=True)
    s.loft('Rolled_short_sleeve',[(sign*.316,.858,.045,.087,.092),(sign*.316,.891,.045,.087,.092)],DARK_GREEN,14)
    s.loft('Bare_forearm',[(sign*.316,.86,.045,.066,.062),(sign*.345,.75,.065,.059,.057),(sign*.352,.676,.075,.057,.052)],SKIN,12,smooth=True)
    s.hand(sign,.645,.352,.075,SKIN,.069)
    s.mesh('Soft_camp_collar',[(sign*.035,1.108,.105),(sign*.11,1.095,.164),(sign*.151,1.027,.204),(sign*.069,1.058,.221)],[(0,1,2,3)],'#76a092')
    s.stroke('Overshirt_edge',[(sign*.055,.571,.246),(sign*.06,.82,.258),(sign*.07,1.066,.213)],.0025,DARK_GREEN)
    s.loft('Rolled_trouser_cuff',[(sign*.15,.104,0,.076,.077),(sign*.15,.145,0,.076,.077)],'#536c7e',12)
    for z,y in [(.075,.104),(.112,.088)]:s.stroke('Canvas_shoe_lace',[(sign*.15-.03,y,z),(sign*.15+.03,y,z)],.002,DENIM)
s.loft('Overshirt_back',[(0,.56,-.09,.237,.118),(0,.81,-.085,.267,.148),(0,1.026,-.065,.239,.13)],GREEN,18,smooth=True)
# School/day-trip backpack with a real flap, seam and shoulder straps.
s.box('Backpack_body',(0,.815,-.249),(.315,.372,.16),ORANGE,.025)
s.box('Backpack_flap',(0,.994,-.263),(.325,.095,.178),'#d29b5d',.016)
s.box('Backpack_lower_pocket',(0,.718,-.343),(.222,.115,.039),'#a77143',.012)
for sign in [-1,1]:
    s.stroke('Backpack_shoulder_strap',[(sign*.11,.69,-.27),(sign*.135,1.064,-.14),(sign*.156,1.087,.085),(sign*.169,.89,.219)],.014,DARK_GREEN)
    s.box('Backpack_strap_buckle',(sign*.167,.889,.226),(.033,.038,.015),'#bdc1b1',.003)
s.stroke('Backpack_flap_seam',[(-.14,.98,-.358),(0,.975,-.358),(.14,.98,-.358)],.0025,'#eed6a3')
# An understated orange patch provides a shared adventure cue with Arthur's yellow.
s.box('Overshirt_woven_patch',(-.168,.932,.183),(.049,.035,.009),ORANGE,.003)
s.finish(['adolescent Grobo proportions','new green overshirt and cotton tee','rolled trousers','canvas sneakers','school/adventure backpack'])
