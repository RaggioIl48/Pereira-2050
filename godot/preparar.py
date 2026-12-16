import json
import subprocess
import tempfile
from pathlib import Path
from shutil import copyfile
from struct import iter_unpack

project = Path(__file__).resolve().parent
root = project.parent

def pack(points):
    return [round(point[axis], 2) for point in points for axis in ("x", "z")]



def prepare(dataset, side):
    world = json.loads((dataset / "world.json").read_text(encoding="utf-8"))
    terrain = world["terrain"]
    bounds = world["meta"]["bounds"]
    cols = terrain["cols"]
    heights = [h for h, in iter_unpack("<h", (dataset / "terrain.bin").read_bytes())]
    buildings = [
        [25 if building["id"] == "bld_osm_w384169521" else building["height"], int(building["id"] == "bld_osm_w384169521"), pack(building["footprint"]), building["id"]]
        for building in world["buildings"]
        if len(building.get("footprint") or []) >= 3
    ]
    roads = []
    for road in world["roads"]:
        if road.get("tunnel"):
            continue
        points = [node["position"] for node in road["nodes"]]
        segments = [point for a, b in zip(points, points[1:]) if a != b for point in (a, b)]
        if segments:
            roads.append([road["width"], int(road["type"] == "peatonal"), pack(segments), road["id"]])
    
    
    places = [["Plaza de Bolívar",0,0],["Centro · Norte",0,-160],["Centro · Sur",0,160],["Centro · Oriente",160,0]]
    exported = []
    for building in world["buildings"]:
        outline = building["footprint"]
        xs = [point["x"] for point in outline]
        zs = [point["z"] for point in outline]
        x, z = (max(xs)+min(xs))/2, (max(zs)+min(zs))/2
        width, depth = max(xs)-min(xs), max(zs)-min(zs)
        if not width or not depth:
            continue
        exported.append({
            **building, "position": {"x": x, "z": z}, "rotationDeg": 0,
            "height": 25 if building["id"] == "bld_osm_w384169521" else building["height"],
            "width": max(1, min(200, width)), "depth": max(1, min(200, depth)),
            "footprint": [{"x": (pt["x"]-x)/width, "z": (pt["z"]-z)/depth} for pt in outline],
        })
    date = world["meta"]["fetchedAt"] + "T00:00:00.000Z"
    proposal = {
        "schemaVersion": 3,
        "metadata": {**world["meta"], "createdAt": date, "updatedAt": date, "units": "m"},
        "buildings": exported, "roads": world["roads"], "areas": world["areas"],
        "junctions": world["junctions"], "waterways": world["rivers"], "props": [],
    }
    (project / f"zona-base-{side}.json").write_text(json.dumps(proposal), encoding="utf-8")
    data = {
        "dataset": world["meta"]["datasetId"],
        "minX": bounds["minX"],
        "minZ": bounds["minZ"],
        "maxX": bounds["maxX"],
        "maxZ": bounds["maxZ"],
        "step": terrain["cellSize"],
        "cols": cols,
        "rows": terrain["rows"],
        "heights": heights,
        "buildings": buildings,
        "roads": roads,
        "places": places,
    }
    (project / f"zona-{side}.json").write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    
    print(side, len(buildings), len(roads))


with tempfile.TemporaryDirectory() as directory:
    subprocess.run(["node", "web/generate-zones.mjs", directory], cwd=root, check=True)
    for side in (3000, 3400, 3800):
        prepare(Path(directory) / f"plaza-{side}", side)
copyfile(root / "web/public/icon-512.png", project / "icono.png")
