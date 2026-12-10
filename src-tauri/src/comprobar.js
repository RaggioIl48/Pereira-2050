(() => {
  if (window.top !== window) return;

  const key = "pereira2050-web-ajustes";
  const stage = "pereira2050-comprobacion";
  let disposed = 0;
  const prototype = window.WebGL2RenderingContext?.prototype;
  if (prototype) {
    const deleteBuffer = prototype.deleteBuffer;
    prototype.deleteBuffer = function (buffer) {
      if (buffer) disposed++;
      deleteBuffer.call(this, buffer);
    };
  }

  const get = (id) => document.getElementById(id);
  const active = () => Number.parseInt(get("sectores")?.textContent ?? "", 10);
  const select = (id, value) => {
    const input = get(id);
    input.value = value;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  };
  async function waitFor(predicate, message) {
    const deadline = performance.now() + 12_000;
    while (!predicate()) {
      if (performance.now() >= deadline) throw new Error(message);
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
  }

  async function run() {
    const original = sessionStorage.getItem(stage);
    const oldSettings = original === null ? localStorage.getItem(key) : JSON.parse(original);
    function restore() {
      sessionStorage.removeItem(stage);
      if (oldSettings === null) localStorage.removeItem(key);
      else localStorage.setItem(key, oldSettings);
    }
    try {
      await waitFor(() => active() > 0, "El mapa no generó sectores: " + get("estado")?.textContent);
      if (!get("instalar").hidden || get("estado").textContent !== "Disponible sin conexión") {
        throw new Error("La vista de escritorio no cargó el mapa local");
      }

      if (original !== null) {
        if (get("calidad").value !== "baja" || get("distancia").value !== "cerca") {
          throw new Error("Los ajustes no sobrevivieron a la recarga");
        }
        restore();
        await window.__TAURI__.core.invoke("resultado_prueba", { error: null });
        return;
      }

      select("distancia", "lejos");
      await waitFor(() => active() >= 30, "No se cargaron los sectores lejanos");
      const nearStart = disposed;
      const farSectors = active();
      select("distancia", "cerca");
      await waitFor(() => active() < farSectors && disposed > nearStart, "La geometría lejana no se liberó");
      select("calidad", "baja");
      sessionStorage.setItem(stage, JSON.stringify(oldSettings));
      location.reload();
    } catch (error) {
      restore();
      await window.__TAURI__.core.invoke("resultado_prueba", { error: String(error) });
    }
  }

  window.addEventListener("DOMContentLoaded", () => void run(), { once: true });
})();
