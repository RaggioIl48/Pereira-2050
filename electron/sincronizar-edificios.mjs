import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import assert from "node:assert/strict";

const git = (...args) => execFileSync("git", args, {maxBuffer: 256 * 1024 ** 2});
const ref = git("rev-parse", "--verify", "origin/Alpha-1^{commit}").toString().trim();
const fromAlpha = path => git("show", ref + ":" + path);
const data = "public/data/pereira-ampliada/";
const catalog = "src/domain/world/sectorCatalog.json";
const pinares = "src/domain/world/pinaresAlamos.data.json";
const ids = new Set();
const changes = new Map();

function transfer(path, newSector = false) {
  const bytes = fromAlpha(path);
  const source = JSON.parse(bytes);
  assert.ok(source.buildings.length, path);
  for (const b of source.buildings) {
    assert.ok(typeof b.id === "string" && b.id && !ids.has(b.id), "ID inválido o duplicado: " + b.id);
    assert.ok(Number.isFinite(b.height) && b.footprint.length >= 3 &&
      b.footprint.every(p => Number.isFinite(p.x) && Number.isFinite(p.z)), b.id);
    ids.add(b.id);
  }
  if (newSector || path === pinares) {
    changes.set(path, bytes);
    return;
  }
  const target = JSON.parse(readFileSync(path));
  assert.deepEqual(source.meta?.origin, target.meta?.origin);
  assert.deepEqual(source.meta?.bounds ?? source.bounds, target.meta?.bounds ?? target.bounds);
  if (!isDeepStrictEqual(target.buildings, source.buildings)) {
    target.buildings = source.buildings;
    changes.set(path, JSON.stringify(target));
  }
}

transfer(data + "world.json");
const sectors = JSON.parse(fromAlpha(catalog));
const existing = JSON.parse(readFileSync(catalog));
assert.deepEqual(sectors.slice(0, existing.length), existing, "Revisar cambios al terreno existente");
for (const [index, {id}] of sectors.entries()) {
  assert.match(id, /^[a-z0-9_-]+$/i);
  const dir = data + "sectors/" + id + "/";
  transfer(dir + "sector.json", index >= existing.length);
  if (index >= existing.length) changes.set(dir + "east.bin", fromAlpha(dir + "east.bin"));
}
transfer(pinares);
changes.set(catalog, fromAlpha(catalog));
for (const [path, content] of changes) {
  mkdirSync(dirname(path), {recursive:true});
  writeFileSync(path, content);
}
git("restore", "--source=" + ref, "--worktree", "--", "public/models/modular-buildings",
  "public/models/plaza-bolivar", "public/models/zones", "src/domain/world/modularAssetCatalog.data.json");
console.log("Alpha-1", ref, ids.size, "edificios únicos");
