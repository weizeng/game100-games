"""Build the island guide, her articulated limbs and the museum lantern in Blender.
Run with blender --background --python scripts/bake-island.py -- --embed.
"""
import bpy, json, math, sys, runpy, re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
out = root / '.artifacts/scenic-models'
tools = runpy.run_path(str(root / 'scripts/bake-scenic-details.py'), run_name='geometry')
sphere, box, mesh = (tools[k] for k in ('sphere','bevel_box','mesh'))
bpy.ops.wm.read_factory_settings(use_empty=True)
tools['materials'].clear()
skin, hair, cream, teal, leather = 'c68965','312325','f7e5bf','247c79','804530'

def body():
    sphere((0,1.19,0),(.216,.31,.145),teal,14,8)
    sphere((0,.943,0),(.19,.113,.129),'304258')
    sphere((0,1.462,0),(.074,.105,.072),skin)
    sphere((0,1.61,-.026),(.123,.153,.116),skin,16,10)
    sphere((0,1.659,.004),(.137,.135,.129),hair,14,8)
    sphere((0,1.536,.116),(.075,.115,.072),hair)
    sphere((0,1.7,0),(.225,.018,.219),'dbb878',20,4)
    sphere((0,1.739,0),(.142,.074,.137),'eac887',16,6)
    sphere((0,1.72,0),(.148,.026,.14),'913c2b',16,4)
    sphere((0,1.603,-.139),(.018,.022,.017),skin,8,5)
    box((0,1.558,-.134),(.039,.008,.009),'924737',.003,1)
    box((0,1.19,.154),(.292,.356,.145),leather,.045,3)
    box((0,1.13,.23),(.234,.139,.053),'bb7950',.021,2)
    box((0,1.282,.226),(.265,.112,.048),'ae633d',.019,2)
    box((0,1.235,.254),(.04,.054,.014),'edbb68',.005,1)
    for sign in (-1,1):
        sphere((sign*.048,1.625,-.133),(.012,.009,.007),hair,8,4)
        sphere((sign*.121,1.595,-.007),(.018,.03,.021),skin,8,4)
        box((sign*.112,1.31,-.108),(.036,.255,.033),leather,.01,1)
        sphere((sign*.107,1.426,.022),(.029,.036,.132),leather,8,5)
    sphere((0,1.417,0),(.148,.039,.108),cream)

def arm():
    sphere((0,-.119,0),(.076,.178,.078),teal)
    sphere((0,-.284,0),(.051,.107,.052),skin)

def forearm():
    sphere((0,-.125,-.018),(.047,.151,.047),skin)
    sphere((0,-.289,-.04),(.039,.071,.049),skin)

def thigh():
    sphere((0,-.172,0),(.094,.252,.111),'344c61')

def shin():
    sphere((0,-.15,.008),(.073,.238,.079),'304258')
    sphere((0,-.34,0),(.062,.076,.063),cream)
    box((0,-.395,-.038),(.14,.114,.237),'a85534',.038,2)
    box((0,-.444,-.038),(.146,.032,.245),cream,.013,1)

def dome():
    for j in range(16):
        def point(k,r,y):
            a=k*math.pi/8
            return (r*math.cos(a),y,r*math.sin(a))
        for i in range(8):
            def rim(k,m):
                return point(k,7.8*math.cos(m*.188),7.2*math.sin(m*.188))
            mesh([rim(j,i),rim(j+1,i),rim(j+1,i+1),rim(j,i+1)],[(0,1,2,3)],'ab4229' if j%2 else 'bd5032')
        mesh([point(j,7.8,0),point(j+1,7.8,0),(0,0,0)],[(0,1,2)],'973724')
    sphere((0,7.14,0),(.73,.48,.73),'a4472c')
    sphere((0,7.95,0),(.145,1.03,.145),'594236')

assets = {}
for k,(name,build) in enumerate([('body',body),('arm',arm),('forearm',forearm),('thigh',thigh),('shin',shin),('dome',dome)]):
    old=set(bpy.data.objects)
    build()
    objects=sorted(set(bpy.data.objects)-old,key=lambda obj:obj.name)
    coll=bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(coll)
    deps=bpy.context.evaluated_depsgraph_get()
    rows=[]
    for obj in objects:
        ev=obj.evaluated_get(deps)
        data=ev.to_mesh()
        data.calc_loop_triangles()
        for tri in data.loop_triangles:
            row=[data.materials[tri.material_index].name]
            for i in tri.vertices:
                x,y,z=obj.matrix_world @ data.vertices[i].co
                row.extend(round(v,4) for v in (x,z,-y))
            rows.append(row)
        ev.to_mesh_clear()
    assets[name]=rows
    for obj in objects:
        for old_coll in list(obj.users_collection):
            old_coll.objects.unlink(obj)
        coll.objects.link(obj)
        obj.location.x+=k*.65 if name!='dome' else 13
        if name not in ('body','dome'):obj.location.z+=1
out.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'island.blend'))
packed=json.dumps(assets,separators=(',',':'))
(out/'island.json').write_text(packed,encoding='utf8')
print({name:len(parts) for name,parts in assets.items()})
if '--embed' in sys.argv:
    path=root/'games/gulangyu/index.html'
    html,count=re.subn(r'(?m)^const figure=.*;$','const figure='+packed+';',path.read_text(encoding='utf8'))
    assert count==1
    path.write_text(html,encoding='utf8',newline='\n')
