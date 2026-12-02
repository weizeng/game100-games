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



group = "boat"
hull = [(-.52,-1),(.52,-1),(.62,.25),(.36,.82),(0,1.24),(-.36,.82),(-.62,.25)]
loft("Hull", "#db5431", hull, [(.64,0,.02),(1,0,.35)])
loft("Deck", "#ffbc75", hull, [(1,0,.35),(.94,0,.45)])
cabin = [(-.41,-.63),(.41,-.63),(.39,.32),(-.39,.32)]
loft("Pilot glass", "#28657a", cabin, [(1,0,.45),(.82,-.06,.86)])
loft("Roof", "#fff0c6", cabin, [(.95,-.06,.86),(.9,-.06,.95)])
ring = [(math.cos(i*(2*math.pi)/8),math.sin(i*(2*math.pi)/8)) for i in range(8)]
loft("Beacon", "#ee7737", ring, [(.11,-.28,.95),(.09,-.28,1.12)])
group = "buoy"
loft("Float", "#ef7145", ring, [(.24,0,0),(.33,0,.18),(.16,0,.38)])
loft("Post", "#174859", ring, [(.095,0,.38),(.082,0,.72)])
loft("Lamp", "#ffe59a", ring, [(.15,0,.72),(.1,0,.92)])
group = "rock"
loft("Basalt", "#597e89", [(1,0),(.5,.7),(-.6,.82),(-1,-.2),(-.2,-.8),(.65,-.6)],
     [(1,0,-.08),(.73,0,.48),(.26,.07,.85)])

with open(target, encoding="utf-8") as source:
    html = source.read()
encoded = json.dumps(models, separators=(",", ":"))
html, count = re.subn(r"(?m)^const MODELS = .*?;$", lambda _: "const MODELS = "+encoded+";", html)
assert count == 1
with open(target, "w", encoding="utf-8", newline="\n") as output:
    output.write(html)
print("Embedded Blender models:", ", ".join(models))
