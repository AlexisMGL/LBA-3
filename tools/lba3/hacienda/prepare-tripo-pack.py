"""Rebuild a human-readable room brief and deterministic Tripo image inputs. No Tripo calls."""
import bpy, json, math, html, sys
from pathlib import Path
from mathutils import Vector

ROOT=Path(__file__).resolve().parents[3]
OUT=ROOT/'assetsSource/lba3/environments/hacienda/tripo-pack-v1'
OUT.mkdir(parents=True,exist_ok=True)
rooms=[
 ('R01','Sas de la porte',10,8,'entry vestibule, recessed guard observation niche, heavy stone arch',[( 'S',0,'E01'),('N',0,'D01')]),
 ('R02','Poste de garde',12,10,'guard office, broad circulation around a central desk placement, wall niches', [('S',0,'D01'),('W',0,'D02'),('E',0,'D03'),('N',0,'D04')]),
 ('R03','Cantine et cuisine',14,12,'canteen with recessed kitchen hearth, pantry alcove, long dining area', [('E',0,'D02')]),
 ('R04','Vestiaire',10,8,'changing room, recessed locker bays, narrow service alcove', [('W',0,'D03')]),
 ('R05','Palier et escalier',10,12,'stair hall, landing, wide rear stair flight represented as separate module', [('S',0,'D04'),('W',0,'D05'),('N',0,'D06')]),
 ('R06','Galerie carcérale',20,12,'prison corridor with four open cell doorways on each long side; central patrol aisle', [('E',0,'D05'),('W',0,'D07'),('N',0,'D08')]),
 ('R07','Cellule type x8',4,5,'single prison cell shell, barred window recess, sleeping alcove, no bars fused to shell', [('S',0,'C01')]),
 ('R08','Infirmerie',12,9,'infirmary, two bed alcoves and washbasin niche, open central treatment aisle', [('E',0,'D07')]),
 ('R09','Atelier et maintenance',12,10,'maintenance workshop, masonry workbench niche, technical service passage', [('S',0,'D08'),('W',0,'D09'),('N',0,'D10')]),
 ('R10','Grottes et réserve',18,12,'old vaulted cave storeroom with asymmetric rock recesses and reused masonry arches', [('E',0,'D09'),('S',0,'E02')]),
 ('R11','Archives',14,12,'archives room, two shelving aisles, central reading space and deep wall niches', [('S',0,'D10'),('W',0,'D06'),('E',0,'D11')]),
 ('R12','Bureau du commandant',12,10,'commanders office, recessed safe niche, arched windows, formal desk area', [('W',0,'D11'),('N',0,'D12')]),
 ('R13','Machinerie ascenseur',8,9,'lift machinery room, floor landing and separated lift cage placement, technical alcoves', [('S',0,'D12'),('N',0,'E03')]),
 ('R14','Tour de contrôle',12,10,'control room with curved observation window niches, radio equipment alcoves and balcony threshold', [('S',0,'E04')]),
]
links=[('E01','EXT','R01','libre'),('D01','R01','R02','libre'),('D02','R02','R03','libre'),('D03','R02','R04','uniforme optionnel'),('D04','R02','R05','libre'),('D05','R05','R06','K1'),('D06','R05','R11','K2'),('D07','R06','R08','libre'),('D08','R06','R09','libre'),('D09','R09','R10','raccourci'),('E02','R10','EXT','raccourci débloqué depuis R10'),('D10','R09','R11','K2'),('D11','R11','R12','K2'),('D12','R12','R13','K3'),('E03','R13','ROOFS','K3 + courant'),('E04','ROOFS','R14','K3')]
props=[('P01','Porte bois renforcée','reinforced arched wooden prison door leaf, iron straps, brass keyhole, no doorway'),('P02','Grille cellulaire','hinged iron barred cell gate, solid frame, keyhole, no wall'),('P03','Coffre du commandant','small elegant steel safe with brass dial, articulated door separate in final assembly'),('P04','Console de contrôle','Twinsun retro mechanical control console, round dials, lever sockets, cream metal and teal enamel, no text'),('P05','Cage ascenseur','open iron lift cage platform, brass controls, no surrounding building'),('P06','Travée arcade','one cream sandstone arched arcade bay, blue mosaic column capitals, no floor extension'),('P07','Tour à dôme','single detailed cream sandstone watchtower, violet ribbed dome, gold finial, no island or buildings'),('P08','Porte technique','arched painted teal metal service door leaf, brass wheel handle, no wall')]
manifest={'version':1,'purpose':'Manual Tripo Studio preparation; no API or generation performed','units':'m','axes':'Blender Z up; plans N at top (+Y); local room center origin, floor Z=0','doorClearWidth':2.0,'doorClearHeight':2.8,'wallHeight':3.6,'wallThickness':.4,'rooms':[], 'connections':[dict(id=i,a=a,b=b,gate=k) for i,a,b,k in links], 'keys':{'K1':'R03 pantry','K2':'R09 maintenance cabinet','K3':'R12 safe'},'exterior':'EXT = island, landing quay, outer wall, open courtyard and roof terraces; enclosed rooms are separate scenes'}
style='Twinsun adventure art direction inspired by Little Big Adventure 2 and the supplied Hacienda concept: warm pale cream sandstone, subtle irregular masonry, curved architectural corners, violet glazed dome accents, blue mosaic trim, brass details, teal technical paint, hand-painted readable textures, whimsical retro machinery. Rich architectural detail without photorealism or generic medieval fantasy. No written room names, no signs, no UI, no characters, no miniature pedestal.'

# Footprints, not decorative overlays: the PNG geometry and assembly plans share these polygons.
def footprint(id,w,d):
 a,b=w/2,d/2
 if id in ['R02','R03','R05','R09']:
  return [(-a,-b),(a,-b),(a,b),(-2,b),(-2,1),(-a,1)]
 if id=='R04':return [(-a,-b),(a,-b),(a,1),(2,1),(2,b),(-2,b),(-2,1),(-a,1)]
 if id=='R10':return [(-9,-4),(-6,-6),(3,-6),(9,-3),(9,3),(5,6),(-3,6),(-9,2)]
 if id=='R11':return [(-a,-b),(a,-b),(a,b),(3,b),(3,2),(-3,2),(-3,b),(-a,b)]
 c=.6 if id=='R07' else (1 if id=='R06' else 1.5)
 return [(-a+c,-b),(a-c,-b),(a,-b+c),(a,b-c),(a-c,b),(-a+c,b),(-a,b-c),(-a,-b+c)]
def door_point(poly,side,offset):
 candidates=[]
 for p,q in zip(poly,poly[1:]+poly[:1]):
  if side in 'NS' and abs(p[1]-q[1])<.001 and min(p[0],q[0])+1<=offset<=max(p[0],q[0])-1:candidates.append((offset,p[1]))
  if side in 'EW' and abs(p[0]-q[0])<.001 and min(p[1],q[1])+1<=offset<=max(p[1],q[1])-1:candidates.append((p[0],offset))
 if not candidates:raise ValueError(f'No valid 2m doorway on {side} offset {offset}')
 return sorted(candidates,key=lambda p:p[1] if side in 'NS' else p[0],reverse=side in 'NE')[0]

# Multiple outdoor entries at different elevations, plus two cross-room loops.
extras={'R03':[('N',2,'E05')],'R04':[('N',0,'E06'),('S',0,'D14')],'R11':[('N',-5,'E08')],'R10':[('N',0,'D13')],'R08':[('N',0,'E07'),('W',0,'D13')],'R09':[('E',0,'D14')]}
rooms=[(i,n,w,d,brief,doors+extras.get(i,[])) for i,n,w,d,brief,doors in rooms]
links += [('E05','EXT','R03','cour de service / N1'),('E06','EXT','R04','galerie de cour / N1'),('E07','EXT','R08','terrasse intermédiaire / N2'),('E08','ROOFS','R11','coursive haute / K2'),('D13','R10','R08','passage secret ouvert depuis grottes'),('D14','R04','R09','conduit de service / uniforme')]
manifest['connections']=[dict(id=i,a=a,b=b,gate=k) for i,a,b,k in links]

def text(path,s): path.parent.mkdir(parents=True,exist_ok=True); path.write_text(s,encoding='utf-8')
def svg_plan(room):
 id,name,w,d,brief,doors=room; scale=34; ox=100; oy=130; W=int(w*scale+200); H=int(d*scale+245)
 poly=footprint(id,w,d);points=' '.join(f'{ox+(x+w/2)*scale},{oy+(d/2-y)*scale}' for x,y in poly)
 lines=[f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><rect width="100%" height="100%" fill="#112b3a"/><defs><clipPath id="floor"><polygon points="{points}"/></clipPath></defs><g font-family="Segoe UI,Arial" fill="#f2dfad">',f'<text x="32" y="40" font-size="24">{id} · {html.escape(name)}</text><text x="32" y="70" font-size="13">PLAN DE MONTAGE — ne pas importer dans Tripo</text>',f'<polygon points="{points}" fill="#dfc69d" stroke="#aa8a64" stroke-width="12"/><g clip-path="url(#floor)">']
 for x in range(1,w): lines.append(f'<path d="M{ox+x*scale} {oy}v{d*scale}" stroke="#b7a07d" stroke-width=".6"/>')
 for y in range(1,d): lines.append(f'<path d="M{ox} {oy+y*scale}h{w*scale}" stroke="#b7a07d" stroke-width=".6"/>')
 lines.append('</g>')
 for side,pos,pid in doors:
  px,py=door_point(poly,side,pos);cx=ox+(px+w/2)*scale;cy=oy+(d/2-py)*scale
  lines.append(f'<rect x="{cx-(scale if side in "NS" else 7)}" y="{cy-(7 if side in "NS" else scale)}" width="{scale*2 if side in "NS" else 14}" height="{14 if side in "NS" else scale*2}" fill="#65cabb"/>')
  lines.append(f'<text x="{cx+12}" y="{cy-13}" font-size="15" fill="#123647">{pid}</text>')
 lines += [f'<text x="{ox}" y="{oy+d*scale+45}" font-size="16">{w} × {d} m · murs 3,6 m · passage 2 × 2,8 m</text>',f'<text x="{ox}" y="{oy+d*scale+72}" font-size="13">N ↑ · sol Z=0 · décor mobile et portes séparés</text>','</g></svg>']
 return ''.join(lines)

def mat(name,color):m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);return m
def box(name,loc,size,material):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=name;o.dimensions=size;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(material);return o
def setup():
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
 sc=bpy.context.scene;sc.render.engine='BLENDER_WORKBENCH';sc.render.resolution_x=1200;sc.render.resolution_y=1200;sc.render.resolution_percentage=100
 sh=sc.display.shading;sh.light='STUDIO';sh.color_type='MATERIAL';sh.show_shadows=True;sh.show_cavity=True;sh.cavity_type='BOTH';sh.background_type='WORLD';sc.world.color=(.92,.92,.92)
 sc.render.image_settings.file_format='PNG';sc.render.film_transparent=False
 return sc
def camera(sc,size,angle):
 bpy.ops.object.camera_add(location=(math.cos(angle)*size,math.sin(angle)*size,size*1.35));c=bpy.context.object;c.rotation_euler=(Vector((0,0,1))-c.location).to_track_quat('-Z','Y').to_euler();c.data.type='ORTHO';c.data.ortho_scale=size*1.42;sc.camera=c
def wall(axis,fixed,length,doors,m):
 cuts=sorted([p for s,p,_ in doors if s==axis]); start=-length/2
 for center in cuts+[length/2+1]:
  end=min(length/2,center-1)
  if end>start:
   mid=(start+end)/2;box('Masonry', (mid,fixed,1.8) if axis in 'NS' else (fixed,mid,1.8),(end-start,.4,3.6) if axis in 'NS' else (.4,end-start,3.6),m)
  if center<length/2:
   box('Door lintel',(center,fixed,3.2) if axis in 'NS' else (fixed,center,3.2),(2,.4,.8) if axis in 'NS' else (.4,2,.8),m)
  start=center+1
def room_render(room,path):
 id,name,w,d,brief,doors=room;sc=setup();stone=mat('Cream sandstone',(.68,.53,.34));trim=mat('Pale carved trim',(.89,.79,.58));floor=mat('Warm paving',(.52,.46,.36));blue=mat('Blue mosaic',(.14,.34,.42))
 poly=footprint(id,w,d);mesh=bpy.data.meshes.new('Polygon floor');mesh.from_pydata([(x,y,0) for x,y in poly],[],[list(range(len(poly)))]);mesh.update();obj=bpy.data.objects.new('True irregular footprint',mesh);bpy.context.collection.objects.link(obj);obj.data.materials.append(floor)
 solid=obj.modifiers.new('Floor thickness','SOLIDIFY');solid.thickness=.25
 doorpts=[(*door_point(poly,s,p),s,pid) for s,p,pid in doors]
 for p,q in zip(poly,poly[1:]+poly[:1]):
  dx,dy=q[0]-p[0],q[1]-p[1];length=math.hypot(dx,dy);ux,uy=dx/length,dy/length;angle=math.atan2(dy,dx)
  cuts=[]
  for x,y,s,pid in doorpts:
   t=(x-p[0])*ux+(y-p[1])*uy;perp=abs((x-p[0])*uy-(y-p[1])*ux)
   if perp<.001 and 1<=t<=length-1:cuts.append(t)
  start=0
  for t in sorted(cuts)+[length+1]:
   end=min(length,t-1)
   if end>start:
    mid=(start+end)/2;o=box('Wall segment',(p[0]+ux*mid,p[1]+uy*mid,1.8),(end-start,.4,3.6),stone);o.rotation_euler.z=angle
    o=box('Cornice',(p[0]+ux*mid,p[1]+uy*mid,3.55),(end-start,.5,.18),trim);o.rotation_euler.z=angle
   if t<length:
    o=box('Door lintel',(p[0]+ux*t,p[1]+uy*t,3.2),(2,.4,.8),trim);o.rotation_euler.z=angle
   start=t+1
 # Distinct structural features; furniture remains separate from generated shells.
 for x,y in poly:box('Corner pier',(x,y,1.8),(.36,.36,3.6),trim)
 if id=='R03':
  box('Kitchen partition',(3,-3,1.4),(.35,4,2.8),stone)
  box('Hearth hood',(5,-4.8,2.8),(2.5,1.4,1),trim)
 if id=='R04':
  for x in [-1.6,1.6]:box('Locker bay pilaster',(x,d/2-.22,1.5),(.22,.6,3),trim)
 if id in ['R02','R08','R11','R12']:
  for x in ([3] if id=='R02' else ([-5,5] if id=='R11' else [-2,2])):box('Recess frame',(x,d/2-.25,2.6),(2,.55,.22),blue)
 if id=='R13':box('Lift landing',(0,1,.04),(3.5,3.5,.08),blue)
 # Same shell, unchanged between views; these are geometry references, not final art.
 for j,angle in enumerate([-math.pi/4,3*math.pi/4]):
  camera(sc,max(w,d),angle);sc.render.filepath=str(path/f'upload_{j+1}.png');bpy.ops.render.render(write_still=True)
 bpy.ops.wm.save_as_mainfile(filepath=str(path/'reference.blend'))

for room in rooms:
 id,name,w,d,brief,doors=room;folder=OUT/'02_rooms'/id;folder.mkdir(parents=True,exist_ok=True)
 text(folder/'plan.svg',svg_plan(room))
 portals=[dict(wall=s,offset=p,id=pid,clearWidth=2,clearHeight=2.8) for s,p,pid in doors]
 if id=='R06':
  # Cell bays are additional portal sockets. One R07 model is instanced eight times.
  portals += [dict(wall=s,offset=x,id=f'C{i+1:02}',clearWidth=2,clearHeight=2.8) for i,(s,x) in enumerate((s,x) for s in ['N','S'] for x in [-7.5,-2.5,2.5,7.5])]
  room=(*room[:5],[(p['wall'],p['offset'],p['id']) for p in portals]);text(folder/'plan.svg',svg_plan(room))
 manifest['rooms'].append(dict(id=id,name=name,width=w,depth=d,footprint=footprint(id,w,d),ports=[dict(p,point=door_point(footprint(id,w,d),p['wall'],p['offset'])) for p in portals],asset=f'{id}_shell.glb',separateScene=True))
 prompt=f'{style}\n\nOne modular roofless room shell only: {brief}. Follow the IRREGULAR floor outline exactly as pictured; do not replace it with a rectangle. Bounding dimensions {w} by {d} metres, walls 3.6m tall, 0.4m thick. Preserve each doorway shown in the reference: '+', '.join(f'{p["wall"]} wall at offset {p["offset"]}m' for p in portals)+'. Door openings remain EMPTY and pass through the wall, 2m wide and 2.8m high. Flat continuous floor, no roof, no ceiling, no terrain outside. Room shell contains structural masonry and built-in recesses only; no furniture, doors, gates, props, text or labels. Keep a detailed hand-painted adventure-game finish. Do not turn it into a solid box, diorama pedestal or a whole castle.'
 text(folder/'prompt_text_to_3d_EN.txt',prompt)
 text(folder/'prompt_image_generation_EN.txt','Use the uploaded structural reference to create ONE refined asset concept image. '+prompt+'\nKeep camera and exact visible doorway positions. Light gray plain background; entire object visible with margins. This is an image-generation prompt, not a Multi-view text field.')
 text(folder/'fiche_FR.md',f'# {id} — {name}\n\nDimensions utiles : {w} × {d} m.\n\nImporter `upload_1.png` et `upload_2.png` ensemble en Multi-view : deux angles du MÊME objet, sans modifier la géométrie entre les vues. Aucun champ de prompt Multi-view n’est supposé. Les textes EN servent au mode Text to 3D ou à Image Generation, si vous souhaitez une passe artistique avant Image to 3D.\n\n`plan.svg` est une fiche de montage humaine, PAS une image à importer. Les portes et accessoires se génèrent séparément. Les deux vues montrent une coque structurelle indicative ; Tripo ne garantit pas ses cotes. Les corniches basses sont à supprimer aux seuils lors du contrôle d’import.\n')
 room_render(room,folder)

for id,name,brief in props:
 folder=OUT/'03_modules'/id;folder.mkdir(parents=True,exist_ok=True)
 text(folder/'prompt_EN.txt',style+'\n\nONE isolated game asset: '+brief+'. All sides finished, no room, no scene background, no letters, no characters. Full object centered, plain light gray background. Distinct functional parts must stay separately editable after import. Generate this item alone, never a collage of variants.')
 text(folder/'fiche_FR.md',f'# {id} — {name}\n\nÀ générer séparément, par Text to 3D avec `prompt_EN.txt`, ou créer d’abord une image unique dans Image Generation puis Image to 3D. Ne pas charger une planche de plusieurs objets.\n\nValidation : géométrie creuse si nécessaire, pas de décor fusionné, textures cohérentes. Pivots, articulations et séparation effective des pièces à contrôler après export ; un prompt ne les garantit pas.\n')

text(OUT/'manifest.json',json.dumps(manifest,ensure_ascii=False,indent=2))
text(OUT/'04_assemblage'/'connexions.csv','id;source;cible;condition\n'+'\n'.join(';'.join(edge) for edge in links))
print('TRIPO_PACKET_ROOMS_RENDERED',len(rooms),str(OUT),flush=True)

# Exterior modules and special interactive objects are isolated inputs, never collages.
for id in ['X01','X02','X03','X04','X05']+[p[0] for p in props]:
 path=OUT/('01_exterior' if id.startswith('X') else '03_modules')/id;path.mkdir(parents=True,exist_ok=True)
 sc=setup();stone=mat('Sandstone',(.72,.57,.38));cream=mat('Cream',(.9,.8,.6));iron=mat('Iron',(.12,.16,.19));wood=mat('Wood',(.35,.22,.12));purple=mat('Violet',(.28,.12,.5));blue=mat('Teal',(.12,.31,.35));gold=mat('Brass',(.67,.49,.18));size=8
 if id=='X01':
  bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1,location=(0,0,-2));o=bpy.context.object;o.scale=(18,22,6);o.data.materials.append(stone);size=48
 elif id=='X02':
  box('Gate left',(-4,0,3),(5,1,6),stone);box('Gate right',(4,0,3),(5,1,6),stone);box('Gate lintel',(0,0,5.5),(3,1,1),cream)
  for x in range(-6,7,2):box('Crenellation',(x,0,6.4),(.8,1,.8),cream)
  size=16
 elif id=='X03':
  box('Courtyard',(0,0,-.2),(20,16,.4),stone)
  for x in [-9,-5,-1,3,7]:box('Gallery pier',(x,6,2),(.5,.7,4),cream)
  box('Gallery entablature',(-1,6,4.1),(19,.9,.6),cream);size=25
 elif id=='X04':
  for y in range(-7,8):box('Dock plank',(0,y,-.1),(5,.94,.2),wood)
  for x in [-2.4,2.4]:
   for y in [-6,-2,2,6]:box('Timber pile',(x,y,-1.2),(.25,.25,3),wood)
  size=20
 elif id=='X05':
  box('Roof terrace',(0,0,-.25),(15,12,.5),stone)
  for x in [-7.5,7.5]:box('Parapet',(x,0,.5),(.4,12,1),cream)
  box('Back parapet',(0,6,.5),(15,.4,1),cream);size=20
 elif id in ['P01','P08']:
  box('Door leaf',(0,0,1.4),(1.85,.18,2.8),wood if id=='P01' else blue)
  for z in [.3,1.4,2.5]:box('Strap',(0,-.12,z),(1.9,.06,.12),iron)
  box('Lock',(.55,-.16,1.3),(.2,.1,.3),gold);size=4
 elif id=='P02':
  for x in [-.9,.9]:box('Frame',(x,0,1.4),(.1,.15,2.8),iron)
  for x in [-.6,-.3,0,.3,.6]:box('Bar',(x,0,1.4),(.055,.09,2.8),iron)
  for z in [.05,1.1,2.75]:box('Cross bar',(0,0,z),(1.9,.12,.09),iron)
  size=4
 elif id=='P03':
  box('Safe',(0,0,.65),(1.2,1,1.3),iron);box('Safe door',(0,-.56,.65),(1.13,.12,1.22),blue);size=2.5
 elif id=='P04':
  box('Control desk',(0,0,.55),(2.7,1.3,1.1),blue);box('Control panel',(0,.35,1.2),(2.7,.4,1.3),cream)
  for x in [-.8,0,.8]:
   bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=.22,location=(x,.1,1.4));bpy.context.object.scale=(1,.2,1);bpy.context.object.data.materials.append(gold)
  size=4
 elif id=='P05':
  box('Lift platform',(0,0,.1),(3,3,.2),iron)
  for x in [-1.45,1.45]:
   for y in [-1.45,1.45]:box('Cage post',(x,y,1.7),(.12,.12,3.4),iron)
  box('Top cage',(0,0,3.4),(3,3,.15),iron);size=6
 elif id=='P06':
  for x in [-2,2]:box('Mosaic pier',(x,0,1.8),(.55,.7,3.6),blue)
  box('Arch entablature',(0,0,3.6),(4.6,.8,.4),cream);size=6
 elif id=='P07':
  bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=2,depth=7,location=(0,0,3.5));bpy.context.object.data.materials.append(stone)
  for j in range(12):
   a=j*math.tau/12;box('Merlon',(2*math.cos(a),2*math.sin(a),7.25),(.5,.5,.7),cream)
  bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,radius=1.9,location=(0,0,7.1));bpy.context.object.scale=(1,1,1.15);bpy.context.object.data.materials.append(purple);box('Finial',(0,0,9.2),(.1,.1,.8),gold);size=13
 for j,angle in enumerate([-math.pi/4,3*math.pi/4]):
  camera(sc,size,angle);sc.render.filepath=str(path/f'upload_{j+1}.png');bpy.ops.render.render(write_still=True)
print('TRIPO_PACKET_ALL_IMAGES_READY',str(OUT),flush=True)
