export function selectWorld(search: string): {path:string; database:string} {
  if (import.meta.env.VITE_ZONAS !== "1" && !["3000","3400","3800"].includes(new URLSearchParams(search).get("zona") ?? "")) return { path:"data/pereira-ampliada/", database:"pereira3d-expanded" };
  const size = new URLSearchParams(search).get("zona");
  const side = size === "3400" || size === "3800" ? size : "3000";
  return { path: "data/plaza-" + side + "/", database: "pereira3d-plaza-" + side };
}

export function currentWorld() {
  return selectWorld(typeof window === "undefined" ? "" : window.location.search);
}
