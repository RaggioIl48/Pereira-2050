export function selectedZone(search: string): string {
  const size = new URLSearchParams(search).get("zona");
  if (size === "3000" || size === "3400" || size === "3800") return size;
  return import.meta.env.VITE_ZONAS === "1" ? "3000" : "full";
}

export function selectWorld(search: string): { path: string; database: string } {
  const side = selectedZone(search);
  if (side === "full") return { path: "data/pereira-ampliada/", database: "pereira3d-expanded" };
  return { path: "data/plaza-" + side + "/", database: "pereira3d-plaza-" + side };
}

export function currentWorld() {
  return selectWorld(typeof window === "undefined" ? "" : window.location.search);
}
