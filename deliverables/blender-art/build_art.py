import bpy, math, random, os, json
from mathutils import Vector
from pathlib import Path
ROOT=Path(__file__).resolve().parent
random.seed(20261130)
PALETTES=[dict(bg='233F3D',floor='788467',stone='657F77',dark='263F39',wood='79563F',roof='98614D',gold='D8B879',paper='E8D6A7',green='557D62',water='6CA5A6',cloth='785059',skin='C9AC89',bright='A8C1A0'),dict(bg='162D57',floor='E3B879',stone='F1DBB0',dark='233563',wood='D67842',roof='EF714C',gold='FFC75D',paper='FFF0C4',green='35A9A2',water='327EBA',cloth='6B51A6',skin='CAA48A',bright='A7E8CB')]
M={};V=0

def mat(hex):
 m=bpy.data.materials.new(hex);m.diffuse_color=tuple(int(hex[i:i+2],16)/255 for i in (0,2,4))+(1,);return m

def reset(v):
 global M,V
 V=v;bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
 M={k:mat(h) for k,h in PALETTES[v].items()}
 s=bpy.context.scene;s.render.engine='BLENDER_WORKBENCH';s.display.shading.light='STUDIO';s.display.shading.studiolight_rotate_z=.45;s.display.shading.color_type='MATERIAL';s.display.shading.show_shadows=True;s.display.shading.show_cavity=True;s.display.shading.cavity_type='BOTH';s.display.shading.curvature_ridge_factor=1.5;s.display.shading.curvature_valley_factor=1.1;s.display.shading.show_object_outline=False;s.display.shading.studiolight_background_alpha=1;s.display.shading.background_type='WORLD';s.world.color=tuple(int(PALETTES[v]['bg'][i:i+2],16)/255 for i in (0,2,4));s.display.render_aa='OFF';s.render.image_settings.file_format='PNG';s.render.resolution_percentage=100;s.view_settings.view_transform='Standard'

def box(n,p,size,k,rot=0):
 bpy.ops.mesh.primitive_cube_add(size=1,location=p);o=bpy.context.object;o.name=n;o.dimensions=size;o.rotation_euler.z=rot;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(M[k]);return o

def cyl(n,p,r,h,k,vertices=12):
 bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=r,depth=h,location=p);o=bpy.context.object;o.name=n;o.data.materials.append(M[k]);return o

def cone(n,p,r,h,k,vertices=4):
 bpy.ops.mesh.primitive_cone_add(vertices=vertices,radius1=r,radius2=0,depth=h,location=p);o=bpy.context.object;o.name=n;o.data.materials.append(M[k]);return o

def uv(n,p,r,k):
 bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=r,location=p);o=bpy.context.object;o.name=n;o.data.materials.append(M[k]);return o

def camera(p,target,scale):
 bpy.ops.object.camera_add(location=p);c=bpy.context.object;c.rotation_euler=(Vector(target)-c.location).to_track_quat('-Z','Y').to_euler();c.data.type='ORTHO';c.data.ortho_scale=scale;bpy.context.scene.camera=c

def render(folder,name,p,target,scale,res=(640,440)):
 camera(p,target,scale);s=bpy.context.scene;s.render.resolution_x,s.render.resolution_y=res;s.render.filepath=str(folder/(name+'.png'));bpy.ops.wm.save_as_mainfile(filepath=str(folder/(name+'.blend')));bpy.ops.render.render(write_still=True);bpy.data.objects.remove(s.camera,do_unlink=True)

def person(x,y,z=0,scale=1,pose=0):
 # Five-head civilian silhouette: softened cheeks, balanced shoulders, no insignia.
 def b(n,dx,dy,dz,w,d,h,k,bevel=0):
  o=box(n,(x+dx*scale,y+dy*scale,z+dz*scale),(w*scale,d*scale,h*scale),k)
  if bevel:
   mod=o.modifiers.new('sprite silhouette bevel','BEVEL');mod.width=bevel*scale;mod.segments=1;o.modifiers.new('weighted normals','WEIGHTED_NORMAL')
  return o
 for dx in [-.095,.095]:
  b('ankle boot',dx,-.035,.07,.14,.23,.14,'dark',.018);b('straight trousers',dx,.005,.31,.13,.17,.41,'stone',.015)
 b('tailored everyday jacket',0,0,.75,.39,.235,.47,'green' if V==0 else 'stone',.035)
 b('jacket hem',0,-.005,.51,.4,.24,.065,'dark',.01);b('front seam',.025,-.129,.75,.015,.012,.34,'gold')
 for dz in [.64,.74,.84]:b('small button',.055,-.138,dz,.018,.013,.018,'gold')
 for side in [-1,1]:
  o=b('relaxed sleeve',side*.251,.01,.76,.12,.16,.37,'green' if V==0 else 'stone',.026);o.rotation_euler.y=side*(.08+pose*.08)
  b('hand',side*.265,-.006,.548,.085,.115,.13,'skin',.018)
 b('neck',0,0,1.025,.115,.12,.12,'skin',.015)
 b('face',0,-.005,1.2,.255,.225,.285,'skin',.04)
 b('hair cap',0,.008,1.35,.267,.23,.1,'dark',.025);b('hair side',-.115,.02,1.25,.045,.2,.17,'dark',.01)
 b('hair part',.065,-.08,1.365,.07,.025,.025,'wood');b('fringe',-.035,-.122,1.32,.14,.025,.04,'dark',.009)
 for dx in [-.058,.058]:b('eyes',dx,-.126,1.225,.022,.014,.022,'dark');b('brow',dx,-.125,1.262,.037,.01,.012,'wood')
 b('nose',0,-.13,1.195,.027,.025,.037,'skin',.006);b('mouth',0,-.126,1.144,.052,.011,.009,'wood')
 b('shirt collar',0,-.13,.994,.16,.022,.08,'paper',.01)

def shelf(x,y,w=1.5):
 box('carved bookcase',(x,y,1.15),(w,.42,2.3),'wood' if not V else 'dark');box('cornice',(x,y,2.36),(w+.18,.52,.16),'gold')
 for row in range(4):
  z=.25+row*.5;box('recess',(x,y-.23,z+.15),(w-.14,.025,.35),'dark')
  for i in range(int(w*8)):
   h=.22+random.random()*.14;box('bound volume',(x-w/2+.15+i*.11,y-.25,z+h/2),(.075,.22,h),random.choice(['cloth','green','paper','roof']));box('gilt spine',(x-w/2+.15+i*.11,y-.365,z+.1),(.075,.012,.018),'gold')
  box('shelf rail',(x,y-.03,z-.04),(w,.5,.08),'gold')

def desk(x,y,w=2.3,d=1.2):
 box('desk top',(x,y,1.05),(w,d,.16),'wood');box('desk inlay',(x,y,1.14),(w-.15,d-.15,.025),'gold');box('writing leather',(x,y,1.16),(w-.28,d-.28,.025),'cloth')
 for dx in [-w/2+.14,w/2-.14]:
  for dy in [-d/2+.15,d/2-.15]:box('desk legs',(x+dx,y+dy,.5),(.16,.16,.9),'dark');box('brass foot',(x+dx,y+dy,.12),(.2,.2,.12),'gold')
 box('paper',(x-.25,y-.12,1.19),(.65,.5,.018),'paper',.12);cyl('ink pot',(x+.7,y+.1,1.23),.09,.13,'dark',8)
 for i in range(5):box('written lines',(x-.25,y-.27+i*.07,1.205),(.43,.013,.007),'stone')
 box('hanging scroll',(x+.3,y-d/2-.02,.86),(.42,.035,.62),'paper');cyl('scroll roller',(x+.3,y-d/2-.03,.56),.04,.45,'gold',8).rotation_euler.y=math.pi/2

def painting(x,y,z,kind):
 box('picture frame',(x,y,z),(1.55,.12,1.16),'gold');box('picture canvas',(x,y-.075,z),(1.36,.025,.97),'water' if kind==0 else 'cloth')
 for i in range(9):
  xx=x-.55+i*.14;h=.12+random.random()*.45;box('painting pigment',(xx,y-.095,z-.4+h/2),(.15,.02,h),'green' if kind==0 else 'paper')

def tree(x,y,s=1):
 cyl('tree trunk',(x,y,.5*s),.09*s,s,'wood',6)
 if V:uv('jade crown',(x,y,1.25*s),.68*s,'green');uv('jade crown highlight',(x-.15*s,y-.1*s,1.5*s),.45*s,'bright')
 else:cone('fir',(x,y,1.3*s),.55*s,1.45*s,'green',7);cone('fir tip',(x,y,1.9*s),.35*s,1*s,'bright',7)

def roof_mesh(x,y,z,w,d,rise,k):
 # Low eaves and readable ridge; no pyramidal placeholder roofs.
 verts=[(x-w/2,y-d/2,z),(x+w/2,y-d/2,z),(x+w/2,y+d/2,z),(x-w/2,y+d/2,z),(x,y-d/2,z+rise),(x,y+d/2,z+rise)]
 faces=[(0,4,5,3),(4,1,2,5),(0,1,4),(3,5,2),(0,3,2,1)]
 mesh=bpy.data.meshes.new('gable roof mesh');mesh.from_pydata(verts,[],faces);mesh.materials.append(M[k]);o=bpy.data.objects.new('low gabled roof',mesh);bpy.context.collection.objects.link(o)
 for i in range(7):
  yy=y-d/2+i*d/6
  for side in [-1,1]:
   strip=box('roof tile course',(x+side*w*.255,yy,z+rise*.5+.015),(w*.56,.025,.028),'gold' if V else 'wood');strip.rotation_euler.y=side*math.atan2(rise,w/2)
 return o

def house(x,y,s=1,modern=False):
 h=1.7 if modern else .8
 o=box('plaster dwelling',(x,y,h*s/2),(1.12*s,.86*s,h*s),'paper' if not modern else 'stone')
 box('stone footing',(x,y,.08*s),(1.2*s,.94*s,.16*s),'dark')
 if V:
  # Innovative split-level courtyard buildings: ceramic roof, roof garden, projected porch.
  box('split upper volume',(x-.17*s,y+.05*s,(h+.16)*s),(.75*s,.68*s,.34*s),'stone')
  box('terracotta folded canopy',(x+.13*s,y-.05*s,(h+.35)*s),(1.43*s,1.08*s,.12*s),'roof',.06)
  box('roof terrace',(x-.3*s,y+.18*s,(h+.47)*s),(.42*s,.48*s,.07*s),'green')
  for j in range(4):box('canopy rib',(x-.49*s+j*.34*s,y,(h+.43)*s),(.025*s,1.04*s,.025*s),'gold')
  box('porch slab',(x+.5*s,y-.62*s,.13*s),(.9*s,.5*s,.12*s),'stone')
  for dx in [.15,.85]:box('slender porch post',(x+dx*s,y-.72*s,.53*s),(.055*s,.055*s,.8*s),'wood')
  box('porch roof',(x+.5*s,y-.66*s,.97*s),(.95*s,.55*s,.08*s),'roof')
 else:
  roof_mesh(x,y,h*s,1.46*s,1.12*s,.4*s,'roof')
  if not modern:
   box('off-center lean-to',(x+.63*s,y+.04*s,.27*s),(.45*s,.61*s,.54*s),'wood');roof_mesh(x+.63*s,y+.04*s,.54*s,.65*s,.8*s,.16*s,'roof')
  box('chimney',(x-.3*s,y+.2*s,(h+.3)*s),(.13*s,.15*s,.65*s),'stone')
 for row in range(3 if modern else 1):
  for dx in [-.3,.27]:
   box('recessed glass',(x+dx*s,y-.438*s,(.47+row*.47)*s),(.18*s,.02*s,.21*s),'water');box('window sill',(x+dx*s,y-.465*s,(.35+row*.47)*s),(.24*s,.075*s,.035*s),'gold');box('shutter',(x+(dx-.12)*s,y-.455*s,(.47+row*.47)*s),(.05*s,.025*s,.24*s),'wood')
 box('offset door',(x+.04*s,y-.45*s,.225*s),(.2*s,.035*s,.43*s),'dark');box('door lintel',(x+.04*s,y-.48*s,.46*s),(.27*s,.06*s,.04*s),'wood')
 box('front step',(x+.04*s,y-.54*s,.055*s),(.34*s,.2*s,.11*s),'stone')

def hall(folder):
 reset(V);box('floor',(0,0,-.15),(11,8,.3),'floor')
 # Distinct architectural language: A ceremonial woven hall; B radial observatory on terraced islands.
 if V==0:
  box('rear wall',(0,3.75,1.7),(11,.28,3.6),'stone');box('left wall',(-5.35,0,1.3),(.26,7.5,2.8),'stone')
  for x in [-5,-3.6,-1.8,1.8,3.6,5]:
   box('fluted pier',(x,3.5,1.75),(.22,.25,3.4),'gold');box('capital',(x,3.48,3.38),(.45,.38,.18),'paper')
  box('window deep recess',(0,3.57,2.16),(2.8,.08,2.2),'dark');box('window landscape',(0,3.49,2.16),(2.6,.05,2),'water')
  for i in range(14):box('distant city',(random.uniform(-1.15,1.15),3.46,1.34+random.random()*.15),(.12,.02,.3+random.random()*.3),'green')
  for x in [-1.25,0,1.25]:box('window mullion',(x,3.42,2.16),(.05,.09,2.12),'gold')
  for x in [-1.65,1.65]:
   for j in range(5):box('velvet drape',(x+j*.07,3.35,2.04),(.08,.15,2.55),'cloth' if j%2 else 'roof')
  box('rug border',(0,-.3,.025),(6.9,5.5,.035),'gold');box('woven rug',(0,-.3,.05),(6.65,5.25,.025),'cloth')
  for x in range(-14,15):
   for y in range(-11,12):box('weave motif',(x*.22,y*.22-.3,.068),(.045,.045,.01),'gold',math.pi/4)
  for i in range(3):
   for x in [-3.15+i*.06,3.15-i*.06]:box('rug braid',(x,-.3,.08),(.025,4.95-i*.1,.01),'paper')
  shelf(-4.9,1.5);shelf(3.9,3.35,1.7);desk(-.8,.5)
  painting(-3,3.52,2.2,0);painting(3.1,3.52,2.2,1)
  for x,y in [(-4,-2.8),(4.2,-2.2),(2.8,1.6)]:
   cyl('candlestick',(x,y,1.02),.06,1.7,'gold',8);cyl('lamp foot',(x,y,.18),.24,.13,'wood',8)
   for dx in [-.18,0,.18]:cyl('wax candle',(x+dx,y,1.92),.035,.25,'paper',6);uv('flame',(x+dx,y,2.1),.045,'gold')
  desk(3.3,-2.2,1.5,.8);person(.8,-1.6,0,.85)
 else:
  # Octagonal nave, suspended star-ring, coral pedestals, bright indigo/tangerine contrast.
  cyl('octagonal terrace',(0,0,-.08),5.8,.3,'dark',8);cyl('inlaid floor',(0,0,.1),5.5,.08,'stone',8)
  for i in range(8):
   a=i*math.tau/8;x,y=4.7*math.cos(a),4.7*math.sin(a);box('radial inlay',(x/2,y/2,.16),(.09,4.8,.02),'gold',-a+math.pi/2)
   if y>-.2:
    box('pier',(x,y,1.8),(.36,.36,3.5),'roof',a);cone('pier lantern',(x,y,3.8),.42,.7,'gold',4)
  cyl('star carpet',(0,-.2,.18),3.8,.04,'cloth',12)
  for i in range(12):
   a=i*math.tau/12;box('star motif',(2.9*math.cos(a),2.9*math.sin(a)-.2,.215),(.5,.13,.02),'gold',a)
  for x,y in [(-3.7,1.5),(3.7,1.5)]:shelf(x,y,1.4)
  desk(0,.9,2.7,1.25);person(.7,-1.5,.2,.86)
  for i in range(8):
   a=i*math.tau/8;x,y=2.7*math.cos(a),2.7*math.sin(a);uv('hanging brass node',(x,y,4),.13,'gold');box('suspended ring link',(x,y,4),(.1,2.15,.1),'gold',-a)
  for x,y in [(-3,-2.4),(3.1,-2.4)]:cyl('instrument plinth',(x,y,.65),.65,1,'roof',6);uv('celestial globe',(x,y,1.5),.5,'water');cyl('globe cap',(x,y,2.02),.1,.08,'gold',8)
  for i in range(5):house(-2.2+i,4.2,.3,False)
 # Additional objects make both rooms complete spaces rather than a sparse asset stage.
 if V==0:
  for x,y in [(-4,-1),(4.4,.3)]:
   cyl('ceramic planter',(x,y,.38),.28,.6,'stone',10)
   for j in range(5):uv('indoor foliage',(x+math.sin(j)*.2,y+math.cos(j)*.2,.8+j*.06),.22,'green')
  box('low storage cabinet',(-3.1,-2.9,.52),(1.3,.6,1),'wood');box('cabinet top',(-3.1,-2.9,1.07),(1.45,.7,.12),'gold')
  for i in range(5):box('archived books',(-3.55+i*.2,-2.9,1.23),(.13,.3,.2+random.random()*.15),'cloth' if i%2 else 'green')
  for x in [-4.4,-2.5,.6,2.4,4.2]:
   for j in range(3):box('wall panel carved line',(x,3.575,.7+j*.2),(.65,.04,.035),'gold')
  cyl('map pedestal',(1.9,1.5,.62),.55,1.1,'wood',8);box('map folio',(1.9,1.5,1.22),(.9,.65,.05),'paper')
 else:
  for i in range(7):
   a=i*math.pi/6+.1;x,y=4.5*math.cos(a),4.5*math.sin(a)
   box('radiating translucent panel',(x,y,2),(.12,1.2,1.55),'water',a)
  for x,y in [(-3.5,-.7),(3.6,-.4)]:
   cyl('hexagonal coffer',(x,y,.55),.48,.9,'roof',6);cyl('lid',(x,y,1.04),.54,.12,'gold',6)
  for i in range(12):
   a=i*math.tau/12;uv('floor inset bead',(3.55*math.cos(a),3.55*math.sin(a)-.2,.24),.065,'bright')
 render(folder,'01-市政大厅',(8,-20,15),(0,.3,1.3),15.8)

def world(folder,modern=False):
 reset(V)
 if V==0:
  box('landmass',(0,0,-.45),(14,12,.85),'green');box('river',(3.1,0,-.01),(1.7,12,.06),'water')
  for i in range(30):
   x=random.uniform(-6.3,6.3);y=random.uniform(-5.3,5.3)
   if x>2.1 and x<4.2:continue
   if abs(x)>4 or abs(y)>4:tree(x,y,random.uniform(.5,.9))
  box('main avenue',(0,0,.03),(9,.65,.045),'floor');box('cross street',(-1,-.3,.04),(.55,9,.04),'floor');box('bridge',(3.1,0,.19),(2.4,.85,.22),'wood')
  for i in range(8):house(-3.6+(i%4)*1.7,-2.5+(i//4)*4, .85,modern)
  for i in range(4):
   x=-4.7+i*1.4;box('cropland',(x,3.8,.04),(1.25,1.4,.08),'floor')
   for j in range(7):box('crop row',(x-.5+j*.16,3.8,.12),(.06,1.25,.13),'gold')
  house(.6,.9,1.2,modern);cyl('civic fountain',(-1.2,1.5,.2),.48,.3,'stone');cyl('water basin',(-1.2,1.5,.37),.36,.06,'water')
  if modern:
   for x in [-4.5,-2.8]:box('factory',(x,4.3,.9),(1.3,1.1,1.8),'wood');cyl('chimney',(x+.4,4.6,2.2),.11,2,'dark',8)
 else:
  box('ocean',(0,0,-.8),(16,14,.3),'water')
  for idx,(x,y,r) in enumerate([(-3,0,3.5),(3,1,2.7),(0,-3,2.3)]):
   cyl('cut stone island',(x,y,-.45),r,1,'dark',6);cyl('sandstone island',(x,y,.1),r*.97,.15,'floor',6)
   for j in range(5):
    a=j*math.tau/5;xx=x+math.cos(a)*r*.6;yy=y+math.sin(a)*r*.6;house(xx,yy,.67,modern)
   if idx==0:house(x,y,1.2,True)
  for x,y,z in [(0,.5,.3),(1,-1.8,.3),(-1.5,-2,.3)]:box('suspended bridge',(x,y,z),(3,.45,.16),'gold',.3 if x==0 else -.6)
  for i in range(15):
   x=random.choice([-5.8,5.7])+random.uniform(-.4,.4);y=random.uniform(-3,3);tree(x,y,.6)
 render(folder,'03-现代城市' if modern else '02-聚落与世界',(8,-20,22),(0,0,.5),19.2)

def atlas(folder):
 reset(V);box('display floor',(0,0,-.12),(11,7,.2),'bg')
 for i in range(4):
  x=-3.8+i*2.5;cyl('character platform',(x,-1,.02),.8,.1,'stone',8);person(x,-1,.08,1.15,i%2)
 for i in range(3):house(-3+i*3,2,.8,False)
 render(folder,'04-人物与建筑素材',(5,-20,11),(0,.5,.9),13.5,(640,400))

def civic_assets(folder):
 reset(V);box('asset display',(0,0,-.15),(13,10,.25),'bg')
 # Shared functional catalog, with a different visual construction language for each edition.
 for idx,(x,y) in enumerate([(-4,-2.7),(0,-2.7),(4,-2.7),(-4,1),(0,1),(4,1)]):
  box('asset plinth',(x,y,-.01),(3,2.7,.12),'floor')
  if idx==0:
   house(x,y,.75);cyl('mill tower',(x,y,1.25),.33,1.6,'paper',8);cone('mill cap',(x,y,2.2),.47,.5,'roof',6)
   for a in [0,math.pi/2]:box('windmill blade',(x,y-.38,1.9),(1.9,.08,.12),'gold',a).rotation_euler.y=a
  elif idx==1:
   house(x,y,.75);box('granary raised',(x,y,.4),(1.45,1.15,.65),'wood')
   for j in range(4):cyl('stored grain',(x-.6+j*.4,y-.9,.25),.18,.45,'gold',8)
  elif idx==2:
   for j in range(4):box('wall segment',(x-1+j*.65,y,.65),(.55,.35,1.3),'stone');box('wall merlon',(x-1+j*.65,y,1.4),(.35,.4,.3),'gold')
   box('gate gap',(x,y-.2,.55),(.46,.06,1),'dark')
  elif idx==3:
   house(x,y,.9);box('market canopy',(x,y-.65,1.3),(2,.8,.15),'cloth')
   for j in range(5):box('produce crate',(x-.7+j*.35,y-.9,.4),(.27,.3,.55),'wood');uv('produce',(x-.7+j*.35,y-.9,.75),.12,'green')
  elif idx==4:
   for j in range(4):box('mine boulder',(x-.8+j*.5,y,.35+j%2*.2),(.55,.9,.7),'stone')
   box('mine opening',(x,y-.49,.45),(.6,.05,.7),'dark');box('mine beam',(x,y-.6,.85),(.9,.15,.13),'wood')
   for xx in [-.4,.4]:box('mine post',(x+xx,y-.6,.45),(.14,.14,.8),'wood')
  else:
   house(x,y,.9,True);cone('civic tower',(x,y,2.8),.45,1.1,'gold',6)
 render(folder,'05-公共建筑与生产设施',(12,-18,18),(0,-.3,.7),17.3,(640,440))

def normal_modes(folder,inherit=False):
 reset(V)
 box('ground',(0,0,-.32),(16,12,.6),'green' if not V else 'floor')
 # River is a flat map feature; assets use a consistent fixed-angle sprite perspective.
 for i in range(22):
  yy=-5.7+i*.55;xx=3.9+math.sin(yy*.75)*.35;box('river bend',(xx,yy,-.005),(1.05,.65,.06),'water',.1*math.sin(yy))
 for x,y,scl in [(-6,-4,.7),(-6,4,.85),(6,4,.65),(6,-4,.8),(-5,4.8,.7),(-3,5,.8),(1,5,.7),(6,2,.7)]:tree(x,y,scl)
 box('main dirt route',(-1,-.3,.025),(10,.55,.05),'wood' if V else 'floor')
 box('spine route',(-1,-.3,.027),(.5,8.2,.055),'wood' if V else 'floor')
 if inherit:
  for i,(x,y) in enumerate([(-4,-2.8),(-2.2,-2.8),(-.4,-2.8),(1.4,-2.8),(-4,1.9),(-2.2,1.9),(-.4,1.9),(1.4,1.9),(-5.6,-.4)]):house(x,y,.82,i%4==0)
  # Distinct medieval town hall, watchtower, market and bridge.
  house(-1,.8,1.25);box('civic sign',(-1,.14,1.8),(.22,.05,.42),'cloth')
  for i in range(13):box('town wall',(-6.2+i,.0+4.1,.6),(.85,.3,1.1),'stone');box('wall merlon',(-6.2+i,4.1,1.25),(.36,.35,.25),'gold')
  cyl('watchtower',(-5.9,3.6,1.25),.5,2.4,'stone',8);cone('tower cap',(-5.9,3.6,2.7),.7,.65,'roof',6)
  box('market cloth',(1.5,1.25,1.05),(1.6,.7,.1),'cloth')
  for dx in [-.65,.65]:box('market posts',(1.5+dx,1.25,.5),(.06,.06,1),'wood')
  box('market counter',(1.5,1.25,.4),(1.5,.55,.6),'wood')
 else:
  for x,y in [(-3.4,-1.8),(-1.6,-2.3),(.25,-2.1),(-4,.9),(-2.2,1.1),(-.3,1.3)]:house(x,y,.78)
  cyl('well ring',(-1,-.2,.25),.33,.4,'stone',10);cyl('well water',(-1,-.2,.46),.22,.025,'water',10)
  for i in range(4):
   x=-5.3+i*1.55;y=-4.3
   box('irregular field plot',(x,y,.045),(1.4,1.3,.08),'wood')
   for j in range(8):box('crop bed',(x-.56+j*.16,y,.1),(.055,1.15,.1),'gold')
  house(-4,3,.6);cyl('mill tapered body',(-4,3,1.1),.25,1.1,'paper',8)
  for angle in [0,math.pi/2]:
   arm=box('mill blade',(-4,2.7,1.7),(1.5,.06,.08),'gold');arm.rotation_euler.y=angle
  box('timber yard',(1.3,2.5,.08),(1.3,1.2,.15),'wood')
  for j in range(5):cyl('logs',(1.1+j*.14,2.5,.28),.08,.9,'wood',7).rotation_euler.x=math.pi/2
 box('bridge deck',(3.9,-.3,.16),(1.8,.82,.2),'wood')
 for yy in [-.7,.1]:box('bridge balustrade',(3.9,yy,.42),(1.8,.05,.45),'gold')
 for xx in [-6.4,-5.2]:box('stone deposit',(xx,2,.18),(.7,.85,.4),'stone')
 person(-1.2,-1.1,.05,.55)
 render(folder,'07-继承模式城镇' if inherit else '06-开拓模式村落',(8,-20,22),(0,-.2,.4),20.7)

for v,name in enumerate(['01-织金世脉','02-星盘群岛']):
 V=v;folder=ROOT/name;folder.mkdir(exist_ok=True);hall(folder);world(folder);world(folder,True);atlas(folder);civic_assets(folder);normal_modes(folder);normal_modes(folder,True)
(ROOT/'render-manifest.json').write_text(json.dumps({'blender':bpy.app.version_string,'designs':['01-织金世脉','02-星盘群岛'],'rendersPerDesign':7,'baseResolution':'640x440 / 640x400','camera':'fixed orthographic 2.5D game view','filter':'nearest pixel display, no render antialiasing','productionGameModified':False},ensure_ascii=False,indent=2))
print('ART_PACKAGES_COMPLETE')
