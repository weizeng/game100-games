"""Run with Blender --background --python scripts/model-auroradock.py."""
import json
import math
import re
import os

import bpy

target = os.path.join(os.path.dirname(__file__), "..", "games", "auroradock", "index.html")
models = {}


def part(name, color, vertices, faces):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    if hasattr(bpy.context, "collection"):
        bpy.context.collection.objects.link(obj)
    else:
        bpy.context.scene.objects.link(obj)
    material = bpy.data.materials.new(name)
    channels = [int(color[i:i+2], 16) / 255 for i in (1, 3, 5)]
    material.diffuse_color = (channels + [1])[:len(material.diffuse_color)]
    mesh.materials.append(material)
    models.setdefault(group, []).append({
        "c": color, "v": [[round(axis, 3) for axis in v.co] for v in mesh.vertices],
        "f": [list(p.vertices) for p in mesh.polygons],
    })


def loft(name, color, outline, rings):
    n = len(outline)
    verts = [(x*s, y*s+offset, z) for s, offset, z in rings for x, y in outline]
    faces = [list(reversed(range(n)))]
    for j in range(len(rings)-1):
        for i in range(n):
            a, b = j*n+i, j*n+(i+1)%n
            faces.append([a, b, b+n, a+n])
    faces.append(list(range(len(verts)-n, len(verts))))
    part(name, color, verts, faces)



hull = [(-.38,-1.01),(.38,-1.01),(.51,-.81),(.55,-.34),(.54,.27),
        (.46,.67),(.30,1.03),(.13,1.28),(0,1.39),(-.13,1.28),
        (-.30,1.03),(-.46,.67),(-.54,.27),(-.55,-.34),(-.51,-.81)]
bow = [(-.25,.45),(.25,.45),(.29,.57),(.19,.98),(0,1.22),(-.19,.98),(-.29,.57)]
group = "cockpit"
loft("Bow shell", "#ecfaf1", hull, [(.95,.20,.32),(1,.20,.43),(.95,.20,.49)])
loft("Bow fairing", "#15a6aa", bow, [(1,.20,.49),(.95,.20,.55)])
loft("Coral bow stripe", "#fa8666", [(-.063,.52),(.063,.52),(.032,1.03),(0,1.14),(-.032,1.03)],
     [(1,.20,.551),(1,.20,.56)])
console = [(-.93,.51),(.93,.51),(.91,.76),(.72,.94),(-.72,.94),(-.91,.76)]
loft("Molded dashboard", "#183d52", console, [(1,0,.21),(1,0,.53),(.92,0,.57)])
loft("Dashboard top", "#25465c", console, [(.92,0,.57),(.90,0,.594)])
for side in (-1, 1):
    post = [(side*x,y,z) for x,y,z in [
        (.71,.62,.53),(.82,.62,.53),(.82,.72,.53),(.71,.72,.53),
        (.82,.82,1.95),(.94,.82,1.95),(.94,.91,1.95),(.82,.91,1.95),
    ]]
    faces = [[3,2,1,0],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[4,5,6,7]]
    part("Windshield pillar", "#286476", post, faces if side==1 else [f[::-1] for f in faces])
ring = [(math.cos(i*math.pi/4),math.sin(i*math.pi/4)) for i in range(8)]
group = "buoy"
loft("Float", "#ef7145", ring, [(.24,0,0),(.33,0,.18),(.16,0,.38)])
loft("Post", "#174859", ring, [(.095,0,.38),(.082,0,.72)])
loft("Lamp", "#ffe59a", ring, [(.15,0,.72),(.1,0,.92)])
group = "rock"
loft("Basalt", "#597e89", [(1,0),(.5,.7),(-.6,.82),(-1,-.2),(-.2,-.8),(.65,-.6)],
     [(1,0,-.08),(.73,0,.48),(.26,.07,.85)])
group = "dock"
loft("Floating pier", "#bf9675", [(-.30,-1.35),(.30,-1.35),(.30,1.35),(-.30,1.35)],
     [(1,0,-.08),(1,0,.20),(.96,0,.25)])
for y in (-1.04, -.52, 0, .52, 1.04):
    loft("Dock plank", "#e2c296", [(-.29,-.23),(.29,-.23),(.29,.23),(-.29,.23)],
         [(1,y,.25),(1,y,.28)])

def sculpt(name, center, scale, color, tilt=0):
    """Smooth ellipsoid tilted in the portrait plane."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, location=center)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    obj.rotation_euler[1] = tilt
    for face in obj.data.polygons:
        face.use_smooth = True
    material = bpy.data.materials.new(name)
    material.diffuse_color = tuple(int(color[i:i+2], 16)/255.0 for i in (0, 2, 4))
    material.specular_intensity = .24
    obj.data.materials.append(material)


def render_navigator():
    import base64
    import tempfile
    from mathutils import Vector

    scene = bpy.data.scenes.new("Otter navigator")
    bpy.context.screen.scene = scene
    sculpt("Storm jacket", (0,0,.55), (.62,.42,.62), "165c65")
    sculpt("Scarf", (0,-.02,.95), (.60,.45,.16), "ec592e", -.08)
    sculpt("Scarf tail", (.32,-.37,.72), (.11,.09,.28), "f26a3b", -.23)
    sculpt("Head", (0,-.01,1.46), (.78,.56,.64), "ac582b")
    sculpt("Aviator cap", (0,.09,1.83), (.76,.54,.40), "633b2b")
    sculpt("Chin", (0,-.32,1.26), (.57,.36,.39), "edbf86")
    for side in (-1, 1):
        sculpt("Ear", (side*.72,-.02,1.62), (.19,.16,.21), "aa623c")
        sculpt("Inner ear", (side*.75,-.15,1.62), (.105,.055,.12), "773f32")
        sculpt("Brow", (side*.31,-.44,1.57), (.24,.12,.22), "c38453", side*.16)
        sculpt("Eye", (side*.30,-.546,1.56), (.123,.085,.15), "221b20")
        sculpt("Catchlight", (side*.30-.032,-.62,1.61), (.039,.018,.043), "fff7df")
        sculpt("Muzzle", (side*.204,-.567,1.30), (.263,.16,.174), "f7ca91", side*.12)
        for dx,dz in ((0,0),(.085,.035),(.065,-.045)):
            sculpt("Whisker root", (side*(.24+dx),-.716,1.3+dz), (.018,.014,.016), "754b36")
        sculpt("Brass rim", (side*.32,-.34,1.97), (.31,.14,.214), "dfa54c", side*.20)
        sculpt("Goggle lens", (side*.32,-.435,1.98), (.251,.09,.154), "1a8496", side*.20)
        sculpt("Lens reflection", (side*.32-.045,-.511,2.025), (.101,.014,.026), "a2e2d8", -.30)
        sculpt("Paw", (side*.45,-.32,.48), (.15,.17,.20), "bd7946", side*.37)
    sculpt("Goggle bridge", (0,-.40,1.98), (.105,.09,.05), "704630")
    sculpt("Nose", (0,-.716,1.405), (.141,.094,.088), "37252a")
    sculpt("Nose glint", (-.034,-.795,1.442), (.039,.012,.014), "d39e83")
    sculpt("Jacket badge", (-.21,-.385,.69), (.082,.032,.082), "e3b76c")
    focus = Vector((0,0,1.14))
    bpy.ops.object.camera_add(location=(1.12,-7.5,2.65))
    scene.camera = bpy.context.object
    scene.camera.rotation_euler = (focus-scene.camera.location).to_track_quat('-Z','Y').to_euler()
    scene.camera.data.type = 'ORTHO'
    scene.camera.data.ortho_scale = 2.55
    for location, energy, tint in [((-3,-4,6),1.25,(1,.88,.74)), ((3,-4,3),.63,(.70,.91,1)), ((2,3,4),1.1,(1,.71,.44))]:
        bpy.ops.object.lamp_add(type='AREA', location=location)
        lamp = bpy.context.object
        lamp.rotation_euler = (focus-lamp.location).to_track_quat('-Z','Y').to_euler()
        lamp.data.energy, lamp.data.size, lamp.data.color = energy*.045, 4, tint
    scene.render.resolution_x = scene.render.resolution_y = 320
    scene.render.resolution_percentage = 100
    scene.render.alpha_mode = 'STRAIGHT'
    scene.render.image_settings.color_mode = 'RGBA'
    with tempfile.TemporaryDirectory() as directory:
        scene.render.filepath = os.path.join(directory, 'navigator.png')
        bpy.ops.render.render(write_still=True)
        with open(scene.render.filepath, 'rb') as png:
            return base64.b64encode(png.read()).decode('ascii')


with open(target, encoding="utf-8") as source:
    html = source.read()
encoded = json.dumps(models, separators=(",", ":"))
portrait = render_navigator()
html, portraits = re.subn(r'(?m)^const NAVIGATOR_PNG = .*?;$',
                         lambda _: 'const NAVIGATOR_PNG = "data:image/png;base64,' + portrait + '";', html)
assert portraits == 1
html, count = re.subn(r"(?m)^const MODELS = .*?;$", lambda _: "const MODELS = "+encoded+";", html)
assert count == 1
with open(target, "w", encoding="utf-8", newline="\n") as output:
    output.write(html)
print("Embedded Blender models:", ", ".join(models))
