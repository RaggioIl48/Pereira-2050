export function selectWorld(search: string): {path:string; database:string} {
  if (import.meta.env.VITE_ZONAS !== "1") return { path:"data/pereira-ampliada/", database:"pereira3d-expanded" };
  const size = new URLSearchParams(search).get("zona");
  const side = size === "480" || size === "960" ? size : "720";
  return { path: "data/plaza-" + side + "/", database: "pereira3d-plaza-" + side };
}

export function currentWorld() {
  return selectWorld(typeof window === "undefined" ? "" : window.location.search);
}
