"""Prepara la ciudad ampliada y el icono para la exportación nativa."""
import json
from pathlib import Path
from shutil import copyfile
from struct import iter_unpack

project = Path(__file__).resolve().parent
root = project.parent
dataset = root / "public/data/pereira-ampliada"
world = json.loads((dataset / "world.json").read_text(encoding="utf-8"))
terrain = world["terrain"]
bounds = world["meta"]["bounds"]
heights = [height for height, in iter_unpack("<h", (dataset / terrain["file"]).read_bytes())]
if len(heights) != terrain["cols"] * terrain["rows"]:
    raise ValueError("El relieve no coincide con las dimensiones del mapa")
catalog = json.loads((root / "src/domain/world/sectorCatalog.json").read_text(encoding="utf-8"))
cols = terrain["cols"]
rows = terrain["rows"]
for entry in catalog:
    directory = dataset / "sectors" / entry["id"]
    sector = json.loads((directory / "sector.json").read_text(encoding="utf-8"))
    extra = sector["extraCols"]
    strip = [height for height, in iter_unpack("<h", (directory / "east.bin").read_bytes())]
    if sector["before"] != bounds or extra <= 0 or len(strip) != rows * extra:
        raise ValueError(f"Extensión incompatible: {entry['id']}")
    heights = [
        height
        for row in range(rows)
        for values in (heights[row * cols:(row + 1) * cols], strip[row * extra:(row + 1) * extra])
        for height in values
    ]
    cols += extra
    bounds = sector["bounds"]
    for kind in ("buildings", "roads"):
        known = {item["id"] for item in world[kind]}
        world[kind].extend(item for item in sector[kind] if item["id"] not in known)


def pack(points):
    return [round(point[axis], 2) for point in points for axis in ("x", "z")]


buildings = [
    [building["height"], int(building["id"] == "bld_osm_w384169521"), pack(building["footprint"]), building["id"]]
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

places = [["Plaza de Bolívar", 0, 0], ["Gobernación · Parque Olaya", 24.15, 607.47],
          ["Aeropuerto Matecaña", -4804.8, -111.45], ["Cuba", -4912.59, 1104.19],
          ["Pinares", 818.41, 1195.34], ["Álamos · Calle 13", 391.18, 1856.94]]
places.extend([[p["label"], p["x"], p["z"]] for p in (item["place"] for item in catalog)])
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
(project / "zona.json").write_text(
    json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
)
copyfile(root / "web/public/icon-512.png", project / "icono.png")
print(f"Ciudad ampliada preparada: {len(buildings)} edificios y {len(roads)} vías.")
