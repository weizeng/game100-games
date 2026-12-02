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

with open(target, encoding="utf-8") as source:
    html = source.read()
encoded = json.dumps(models, separators=(",", ":"))
html, count = re.subn(r"(?m)^const MODELS = .*?;$", lambda _: "const MODELS = "+encoded+";", html)
assert count == 1
with open(target, "w", encoding="utf-8", newline="\n") as output:
    output.write(html)
print("Embedded Blender models:", ", ".join(models))
