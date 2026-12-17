"""Project the local OSM extract for the Gulangyu walk. Use --embed to update the HTML.
Source bbox 118.048,24.435,118.078,24.459. © OpenStreetMap contributors, ODbL.
The two shore way IDs and viewing positions refer to this snapshot. Verify the
route and inspect the coast again when updating the extract.
"""
import collections
import json
import math
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

root = Path(__file__).resolve().parents[1]
xml = ET.parse(root / ".artifacts/gulangyu.osm").getroot()
nodes = {e.get("id"): (
    round((float(e.get("lon")) - 118.0624) * 111195 * math.cos(math.radians(24.446)), 1),
    round((24.446 - float(e.get("lat"))) * 111195, 1)
) for e in xml.findall("node")}
ways = {e.get("id"): ([k.get("ref") for k in e.findall("nd")],
                      {k.get("k"): k.get("v") for k in e.findall("tag")})
        for e in xml.findall("way")}
first, second = (ways[i][0] for i in ("164669117", "993673314"))
assert first[-1] == second[0] and second[-1] == first[0]
shore = [nodes[i] for i in first + second[1:]]

def inside(point):
    x, z = point
    return sum(1 for (a,b),(c,d) in zip(shore, shore[1:])
               if (b>z) != (d>z) and a+(c-a)*(z-b)/(d-b)>x) % 2

adj = collections.defaultdict(set)
lines = []
for ids, tags in ways.values():
    road = tags.get("highway")
    if road not in ("residential","pedestrian","footway","path","service","living_street","steps","unclassified"):
        continue
    if tags.get("access") == "private" or not any(inside(nodes[i]) for i in ids):
        continue
    for a,b in zip(ids, ids[1:]):
        if math.dist(nodes[a], nodes[b]) < .05:
            raise ValueError("Duplicate road vertices")
        adj[a].add(b)
        adj[b].add(a)
    kind = 3 if tags.get("name") == "四十四桥" else 2 if road == "steps" else int(road in ("footway","path"))
    lines.append((ids,kind))

targets = [(269.6,-551.7),(85.4,-496.1),(392.1,-69.6),(975.0,213.5),(-15.4,151.8),(204.6,363.8),(184.3,531.9)]
queue = [min(adj, key=lambda i: math.dist(nodes[i],targets[0]))]
seen = set(queue)
for i in queue:
    for j in adj[i] - seen:
        seen.add(j)
        queue.append(j)
points = [nodes[i] for i in sorted(seen)]
lookup = {v:i for i,v in enumerate(sorted(seen))}
paths = [[kind, *[lookup[i] for i in ids]] for ids,kind in lines if ids[0] in seen]
stops = [points.index(p) for p in targets]
packed = json.dumps(dict(shore=shore, points=points, paths=paths, stops=stops), separators=(",",":"))
print(len(points), "nodes,", len(paths), "ways")
if "--embed" in sys.argv:
    path = root / "games/gulangyu/index.html"
    html, count = re.subn(r"(?m)^const streets=.*;$", "const streets="+packed+";", path.read_text(encoding="utf8"))
    assert count == 1
    path.write_text(html, encoding="utf8", newline="\n")
