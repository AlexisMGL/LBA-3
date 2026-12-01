"""Game-design source, scaled plan and walkability audit. Does not modify game scenes."""
import json, math, heapq, html
from pathlib import Path
ROOT=Path(__file__).resolve().parents[3]
OUT=ROOT/'assetsSource/lba3/environments/hacienda/tripo-pack-v1/02_rooms/R10/game-design-v3'
OUT.mkdir(parents=True,exist_ok=True)
outline=[(5,0),(17.5,0),(17.5,2.5),(25,2.5),(25,5),(30,5),(30,18.75),(25,18.75),(25,22.5),(16.25,22.5),(16.25,25),(3.75,25),(3.75,21.25),(0,21.25),(0,8.75),(3.75,8.75),(3.75,3.75),(5,3.75)]
data={'revision':'R10-game-design-v3','status':'design proposal; no gameplay or Tripo generation',
 'units':'project metres; Blender XY floor / Z up; plan north is y=0',
 'grid':{'horizontal':.625,'vertical':.3125},'outline':outline,
 'surfaces':[
 {'id':'north_terrace','rect':[5,0,17.5,6.25],'height':2.5},
 {'id':'ramp_north','rect':[11.25,6.25,15,12.5],'height_north':2.5,'height_south':1.25},
 {'id':'middle_terrace','rect':[7.5,12.5,20,16.25],'height':1.25},
 {'id':'ramp_east','rect':[20,12.5,26.25,16.25],'height_west':1.25,'height_east':0}],
 'obstacles':[{'id':'rock_spur','rect':[8.75,8.125,11.25,11.25],'height':3.75}],
 'water':{'rect':[1.875,9.375,6.25,15.625],'bottom':-.625,'separate_mesh':True},
 'optional_platforms':[{'id':'J1','rect':[2.8125,12.5,5.3125,15],'height':.625},{'id':'J2','rect':[2.8125,8.75,5.3125,11.25],'height':1.25}],
 'ports':[{'id':'D09','to':'R09 maintenance','pos':[30,12.5,0],'landing':[28.125,12.5,0],'width':2.5},
 {'id':'E02','to':'exterior coastal quay','pos':[0,17.5,0],'landing':[1.25,17.5,0],'width':2.5,'gate':'opens from inside using lever S1'},
 {'id':'D13','to':'R08 infirmary basement landing, then separate stair transition','pos':[11.25,0,2.5],'landing':[11.25,1.25,2.5],'width':2.5,'gate':'opens using lever S1'}],
 'combat':{'rect':[17.5,5,26.25,12.5],'enemy':'E1 native prison guard, one active on lower floor','spawn':[21.875,8.75,0],
 'patrol':[[19.375,6.875],[24.375,6.875],[24.375,10.625],[19.375,10.625]],'no_props':True,'entry_buffer':'D09 landing is outside patrol envelope'},
 'upper_enemy':{'id':'E2','spawn':[17.5,14.375,1.25],'active':'optional later encounter, one guard on terrace; do not activate with E1 in first prototype'},
 'lever':{'id':'S1','pos':[7.5,3.125,2.5],'opens':['E02','D13']},
 'return_ladder':{'id':'L1','pos':[6.25,13.125],'from':-.625,'to':0,'note':'water recovery required before optional jumps enabled; not audited by walk test'},
 'camera':{'direction':'from south toward north; hide foreground shell','zones':['entry / lower chamber','north terrace reveal'],
 'requirement':'door landings and combat area unobstructed; actual game camera still to test'},
 'exploration_mode':{'enemies':False,'all_gates_open':True},
 'limits':['optional jump distances require native athletic-controller playtest','actor animation and camera occlusion untested','R08 and exterior reciprocal landing geometry still to author','Tripo cannot supply collisions or exact navigation']}
(OUT/'level-design.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf-8')
def inside(p,poly):
 x,y=p;c=False
 for (a,b),(d,e) in zip(poly,poly[1:]+poly[:1]):
  if (b>y)!=(e>y) and x<(d-a)*(y-b)/(e-b)+a:c=not c
 return c
def rect(p,r):return r[0]<=p[0]<=r[2] and r[1]<=p[1]<=r[3]
def height(p):
 if not inside(p,outline) or rect(p,data['water']['rect']) or any(rect(p,o['rect']) for o in data['obstacles']):return None
 x,y=p
 for s in data['surfaces']:
  if rect(p,s['rect']):
   if 'height' in s:return s['height']
   if s['id']=='ramp_north':return 2.5-(y-6.25)/5
   return 1.25-(x-20)/5
 return 0
# Conservative reserved actor disc Ø1.25 m, not a measurement of native animation.
STEP=.3125;R=.625
def valid(p):
 h=height(p)
 if h is None:return False
 for i in range(16):
  q=(p[0]+R*math.cos(i*math.tau/16),p[1]+R*math.sin(i*math.tau/16));hq=height(q)
  if hq is None or abs(hq-h)>.18:return False
 return True
def node(p):return (round(p[0]/STEP),round(p[1]/STEP))
nodes={(i,j) for i in range(97) for j in range(81) if valid((i*STEP,j*STEP))}
def path(a,b):
 start=node(a);end=node(b);queue=[start];prev={start:None}
 if start not in nodes or end not in nodes:raise ValueError(f'Unwalkable endpoint: {a}, {b}')
 for v in queue:
  if v==end:break
  for dx,dy in [(1,0),(-1,0),(0,1),(0,-1)]:
   n=(v[0]+dx,v[1]+dy)
   if n not in nodes or n in prev:continue
   if abs(height((v[0]*STEP,v[1]*STEP))-height((n[0]*STEP,n[1]*STEP)))>.08:continue
   prev[n]=v;queue.append(n)
 if end not in prev:raise ValueError(f'No continuous walking path {a} -> {b}')
 route=[];v=end
 while v is not None:route.append([v[0]*STEP,v[1]*STEP,height((v[0]*STEP,v[1]*STEP))]);v=prev[v]
 return route[::-1]
tests=[('D09 → levier S1',(28.125,12.5),(7.5,3.125)),('S1 → D13',(7.5,3.125),(11.25,1.25)),('S1 → E02',(7.5,3.125),(1.25,17.5)),('boucle basse D09 → E02',(28.125,12.5),(1.25,17.5))]
results=[{'name':n,'passed':True,'route':path(a,b)} for n,a,b in tests]
for pt in data['combat']['patrol']:
 if not valid(pt):raise ValueError('Invalid patrol waypoint')
for a,b in zip(data['combat']['patrol'],data['combat']['patrol'][1:]+data['combat']['patrol'][:1]):path(a,b)
for i in range(1,28):
 for j in range(1,24):
  if height((17.5+i*STEP,5+j*STEP))!=0:raise ValueError('Combat reserve must be continuous flat dry floor')
(OUT/'walkability-audit.json').write_text(json.dumps({'method':'2D heightfield, 0.3125 m samples; disc radius 0.625 m; 16 clearance samples; ramps only, no jumps or ladder traversal. Not engine physics.', 'routes':results,'patrol_loop':True,'engine_tested':False},indent=2),encoding='utf-8')
# Vector plan: annotations live outside architecture. Never a Tripo input.
S=28;OX=85;OY=120
def X(x):return OX+x*S
def Y(y):return OY+y*S
parts=['<svg xmlns="http://www.w3.org/2000/svg" width="1420" height="1080" viewBox="0 0 1420 1080"><defs><pattern id="grid" width="17.5" height="17.5" patternUnits="userSpaceOnUse"><path d="M17.5 0H0V17.5" fill="none" stroke="#b29e7d" stroke-width=".55"/></pattern><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10" fill="#f4d58b"/></marker></defs><rect width="100%" height="100%" fill="#142730"/><g font-family="Segoe UI,Arial" fill="#f3e6c8"><text x="45" y="46" font-size="28" font-weight="700">R10 · Une grotte conçue pour jouer</text><text x="45" y="77" font-size="16">Proposition V3 · plan coté et zones de jeu · ne pas envoyer ce document à Tripo</text>']
pts=' '.join(f'{X(x)},{Y(y)}' for x,y in outline)
parts+=[f'<polygon points="{pts}" fill="#c7b18b" stroke="#665448" stroke-width="14"/><polygon points="{pts}" fill="url(#grid)"/>']
def box(r,color,stroke='#233944',sw=2,dash=''):
 parts.append(f'<rect x="{X(r[0])}" y="{Y(r[1])}" width="{(r[2]-r[0])*S}" height="{(r[3]-r[1])*S}" fill="{color}" stroke="{stroke}" stroke-width="{sw}" stroke-dasharray="{dash}"/>')
def label(x,y,text,size=14,color='#23343d'):
 parts.append(f'<text x="{X(x)}" y="{Y(y)}" font-size="{size}" fill="{color}" font-weight="600">{html.escape(text)}</text>')
box(data['water']['rect'],'#376e80');label(2.15,12,'EAU',12,'#d3f3f0')
for s in data['surfaces']:
 box(s['rect'],'#c092b7' if s['id']=='north_terrace' else '#8cb6ae' if s['id']=='middle_terrace' else '#a7b0ae')
box(data['obstacles'][0]['rect'],'#686071');label(8.9,9.8,'ROC',12,'#fff')
for p in data['optional_platforms']:box(p['rect'],'#a5c2d0');label(p['rect'][0]+.2,p['rect'][1]+.8,p['id'],13)
label(6.25,2.1,'TERRASSE +2,50 m',15);label(8,15.5,'COURSIVE +1,25 m',14)
label(11.6,8.4,'RAMPE',12);label(20.8,14.1,'RAMPE',12);label(20.8,15.1,'3,75 m large',11)
box(data['combat']['rect'],'#00000000','#b66b50',3,'8 5');label(18,4.7,'RENCONTRE · 8,75 × 7,50 m',12)
route=results[0]['route'];parts.append('<polyline points="'+' '.join(f'{X(x)},{Y(y)}' for x,y,z in route)+'" fill="none" stroke="#fae1a0" stroke-width="5" marker-end="url(#arrow)"/>')
pat=data['combat']['patrol'];parts.append('<polyline points="'+' '.join(f'{X(x)},{Y(y)}' for x,y in pat+[pat[0]])+'" fill="none" stroke="#b14c49" stroke-width="3" stroke-dasharray="8 5"/>')
for x,y,t,c in [(21.875,8.75,'E1','#b14c49'),(17.5,14.375,'E2','#9e6957'),(7.5,3.125,'S1','#ab8235')]:
 parts.append(f'<circle cx="{X(x)}" cy="{Y(y)}" r="17.5" fill="{c}" stroke="#fff1d0" stroke-width="2"/>');label(x-.43,y+.19,t,12,'#fff')
for p in data['ports']:
 x,y,z=p['pos'];parts.append(f'<circle cx="{X(x)}" cy="{Y(y)}" r="8" fill="#f3df9d"/>');label(x+.3,y-.45,p['id'],17,'#fff4d0')
label(1,19,'QUAI / E02 · sol 0',14);label(6.5,23,'BOUCLE BASSE · sol 0 · sans saut obligatoire',14)
label(26.5,16.6,'ACCUEIL',12);label(26.5,17.4,'sans ennemi',11)
parts.append(f'<path d="M{X(0)} {Y(26)}H{X(10)}" stroke="#f1dfba" stroke-width="3"/>');label(0,27,'0',13,'#fff');label(10,27,'10 m',13,'#fff')
notes=[('01 · Lire avant d’agir','D09 : palier de 3,75 m de profondeur.','L’ennemi reste hors du seuil de transition.'),('02 · Une vraie rencontre','8,75 × 7,50 m réservés ; aucun meuble.','Patrouille basse avec boucle et recul.'),('03 · Parcours en hauteur','Deux rampes de 3,75 m de large.','Sol 0 → +1,25 → +2,50 m, sans saut.'),('04 · Choisir son chemin','Contourner le rocher par le bas ;','revenir au quai ou monter vers l’infirmerie.'),('05 · Observer puis ouvrir','S1 en hauteur ouvre E02 et D13.','Le retour utilise le même chemin libre.'),('06 · Plateformes facultatives','J1 / J2 : paliers 2,50 × 2,50 m.','Écarts à tester avec le saut natif LBA2.'),('07 · Ennemis séparés du décor','E1 et E2 : emplacements proposés.','Exploration : aucun ennemi, portes ouvertes.')]
for i,lines in enumerate(notes):
 yy=137+i*111
 parts.append(f'<text x="980" y="{yy}" font-size="18" fill="#efd298" font-weight="700">{html.escape(lines[0])}</text>')
 for j,line in enumerate(lines[1:]):parts.append(f'<text x="980" y="{yy+28+j*23}" font-size="14">{html.escape(line)}</text>')
parts.append('<text x="45" y="968" font-size="17" fill="#efd298">Ancrage LBA2 : scènes 19 et 20 · pont / fosse / levier / grille / créatures à différentes hauteurs.</text><text x="45" y="1000" font-size="15">Audit géométrique : quatre trajets et boucle E1, gabarit réservé Ø1,25 m. Physique, caméra et sauts natifs restent à tester.</text></g></svg>')
(OUT/'plan-jouable.svg').write_text(''.join(parts),encoding='utf-8')
print('DESIGN_WRITTEN; four walking routes and patrol loop passed; engine not tested')
