"""Author and triangulate the offline scenery and characters in Blender."""
import json
import math
from pathlib import Path
import re
import sys

import bpy

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / ".artifacts" / "scenic-models"
OUTPUT.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
materials = {}

def material(hex_color):
    if hex_color not in materials:
        rgb = tuple(int(hex_color[i:i+2], 16)/255 for i in (0, 2, 4))
        mat = bpy.data.materials.new(hex_color)
        mat.diffuse_color = (*rgb, 1)
        materials[hex_color] = mat
    return materials[hex_color]

def finish(obj, color):
    obj.data.materials.append(material(color))
    return obj

def sphere(center, scale, color, segments=10, rings=6):
    # Asset coordinates use Y up. Blender uses Z up.
    x,y,z = center
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, location=(x,-z,y))
    obj = bpy.context.object
    obj.scale = (scale[0], scale[2], scale[1])
    return finish(obj, color)

def bevel_box(center, scale, color, width=.02, segments=2):
    x,y,z = center
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x,-z,y))
    obj = bpy.context.object
    obj.dimensions = (scale[0],scale[2],scale[1])
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    bevel = obj.modifiers.new("Rounded edges", "BEVEL")
    bevel.width = width
    bevel.segments = segments
    return finish(obj, color)

def mesh(vertices, faces, color):
    datablock = bpy.data.meshes.new("Surface")
    datablock.from_pydata([(x,-z,y) for x,y,z in vertices], [], faces)
    datablock.update()
    obj = bpy.data.objects.new("Surface", datablock)
    bpy.context.collection.objects.link(obj)
    return finish(obj, color)

def person():
    sphere((0,1.18,0),(.222,.285,.135),"426970",10,5)
    sphere((0,1.424,0),(.063,.075,.06),"b6846f",8,4)
    sphere((0,1.546,-.019),(.108,.123,.094),"c59176",12,6)
    sphere((0,1.618,.006),(.114,.064,.102),"302a26",12,5)
    sphere((0,1.24,.11),(.155,.211,.082),"9b6c43",10,5)
    bevel_box((0,1.34,-.119),(.113,.065,.013),"e9d4ae",.012)
    for x in (-.09,.09):
        bevel_box((x,1.226,.118),(.026,.274,.066),"66543e",.01)

def pigeon():
    sphere((0,0,.085),(.106,.078,.251),"6b7880")
    sphere((0,.077,-.121),(.068,.074,.092),"586975")
    sphere((0,.024,-.081),(.066,.051,.084),"69817e")
    mesh([(-.029,.065,-.18),(.029,.065,-.18),(0,.045,-.26),(0,.015,-.174)],
         [(0,1,2),(0,2,3),(2,1,3)],"ad947a")
    mesh([(-.066,.025,.19),(.066,.025,.19),(.108,.014,.364),(-.108,.014,.364)],
         [(0,1,2,3)],"4f5c65")

def wing():
    mesh([(0,0,-.053),(.22,.025,-.105),(.47,.012,-.058),(.64,-.026,.06),
          (.50,-.036,.108),(.32,-.026,.241),(.13,-.005,.22),(0,0,.13)],
         [(0,1,2,6,7),(2,3,4,5,6)],"798591")
    for i in range(5):
        x=.17+i*.089
        mesh([(x,0,.12),(x+.071,-.02,.10),(x+.127,-.038,.206-i*.019),
              (x+.073,-.035,.248-i*.016)],[(0,1,2,3)],"495862" if i%2 else "586a75")

def finial():
    # Roof ornament drawn for the stylized gate, with a curled tail and raised crest.
    bevel_box((0,.085,0),(.29,.17,.43),"a76b24",.032)
    sphere((0,.291,.015),(.126,.164,.181),"eab448",12,7)
    sphere((0,.41,-.125),(.09,.089,.116),"edc267",12,7)
    sphere((0,.387,-.205),(.056,.041,.083),"d29432")
    sphere((0,.484,-.127),(.041,.077,.041),"f0c361",8,5)
    sphere((0,.33,.153),(.075,.168,.077),"d59c3c")
    sphere((0,.484,.209),(.051,.06,.056),"edc267")
    for x in (-.053,.053):
        sphere((x,.428,-.181),(.022,.022,.018),"604321",8,4)

def baluster():
    bevel_box((0,.078,0),(.33,.156,.33),"c6bea9",.02)
    bevel_box((0,.466,0),(.214,.71,.214),"e4dac2",.028)
    bevel_box((0,.827,0),(.28,.1,.28),"cec4af",.018)
    sphere((0,.93,0),(.151,.129,.151),"ede3cc",12,7)
    for i in range(6):
        a=2*math.pi*i/6
        sphere((.101*math.cos(a),.99,.101*math.sin(a)),(.055,.068,.055),"ede4d1",8,5)

def merlon():
    # Hundreds of instances line the wall. Keep the chamfer and cut vertex cost.
    bevel_box((0,.205,0),(.42,.45,.52),"a5a391",.027,1)
    bevel_box((0,.49,0),(.48,.12,.59),"c7bca2",.021,1)
    for side in (-1,1):
        bevel_box((side*.195,.176,.023),(.048,.044,.45),"747b6f",.012,1)

def eave_bracket():
    # Layered timber arms, painted end grain, and the gold cap below the eaves.
    bevel_box((0,.08,0),(.37,.16,.33),"4f4235",.018,1)
    bevel_box((0,.22,0),(.64,.16,.38),"316257",.021,1)
    bevel_box((0,.34,0),(.44,.12,.69),"325a60",.017,1)
    bevel_box((0,.47,0),(.79,.14,.48),"2f655f",.022,1)
    bevel_box((0,.59,0),(.67,.105,.77),"987345",.018,1)
    for side in (-1,1):
        bevel_box((side*.274,.22,.197),(.11,.077,.026),"bb9456",.008,1)
        bevel_box((side*.343,.47,.247),(.095,.067,.026),"c29c5e",.008,1)
        bevel_box((0,.37,side*.35),(.27,.055,.026),"b58b50",.006,1)

def tile_end():
    sphere((0,0,0),(.083,.084,.034),"b77629",10,5)
    sphere((0,0,.028),(.064,.066,.015),"dc9c36",10,5)
    sphere((0,0,.043),(.028,.028,.011),"e4b44e",8,4)

if __name__ == '__main__':
    # Keep the editable Blender collections and export each mesh asset as one array.
    assets = {}
    for name, build in [("visitor",person),("bird",pigeon),("wing",wing),
                        ("finial",finial),("baluster",baluster),("merlon",merlon),
                        ("eaveBracket",eave_bracket),("tileEnd",tile_end)]:
        existing = set(bpy.data.objects)
        build()
        created = sorted(set(bpy.data.objects)-existing,key=lambda o:o.name)
        collection = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(collection)
        for obj in created:
            for former in list(obj.users_collection):
                former.objects.unlink(obj)
            collection.objects.link(obj)
        depsgraph = bpy.context.evaluated_depsgraph_get()
        triangles = []
        for obj in created:
            evaluated = obj.evaluated_get(depsgraph)
            data = evaluated.to_mesh()
            data.calc_loop_triangles()
            for tri in data.loop_triangles:
                values = [data.materials[tri.material_index].name]
                for i in tri.vertices:
                    x,y,z = obj.matrix_world @ data.vertices[i].co
                    values.extend(round(v,4) for v in (x,z,-y))
                triangles.append(values)
            evaluated.to_mesh_clear()
        assets[name] = triangles
        # Lay out the editable source pieces side by side after exporting local coordinates.
        offset = (len(assets) - 1) * 2.2
        for obj in created:
            obj.location.x += offset
    bpy.ops.wm.save_as_mainfile(filepath=str(OUTPUT/"scenic-details.blend"))
    packed = json.dumps(assets, separators=(",", ":"))
    (OUTPUT/"mesh.json").write_text(packed, encoding="utf8")

    if "--embed" in sys.argv:
        for game_id in ("tiananmen", "greatwall"):
            filename = ROOT / "games" / game_id / "index.html"
            html = filename.read_text(encoding="utf8")
            html, replacements = re.subn(
                r"(?m)^const baked=\{.*\};$", lambda _: f"const baked={packed};", html,
            )
            if replacements != 1:
                raise ValueError(f"Could not locate one Blender mesh block in {filename}")
            filename.write_text(html, encoding="utf8", newline="\n")
