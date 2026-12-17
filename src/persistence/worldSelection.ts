export function selectWorld(search: string): {path:string; database:string} {
  const size = new URLSearchParams(search).get("zona");
  const fullCity = import.meta.env.MODE === "electron" && size === "full";
  if (fullCity || (import.meta.env.VITE_ZONAS !== "1" && !["3000","3400","3800"].includes(size ?? ""))) {
    return { path: "data/pereira-ampliada/", database: "pereira3d-expanded" };
  }
  const side = size === "3400" || size === "3800" ? size : "3000";
  return { path: "data/plaza-" + side + "/", database: "pereira3d-plaza-" + side };
}

export function currentWorld() {
  return selectWorld(typeof window === "undefined" ? "" : window.location.search);
}
