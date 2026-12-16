(() => {
  if (window.top !== window) return;
  const find = (id) => document.querySelector('[data-testid="' + id + '"]');

  async function waitFor(predicate, message) {
    const deadline = performance.now() + 80_000;
    while (!predicate()) {
      const error = find("world-error");
      if (error) throw new Error(error.textContent);
      if (performance.now() >= deadline) throw new Error(message);
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }

  async function run() {
    try {
      await waitFor(
        () => document.querySelector("canvas") && !find("world-loading") && find("student-places")?.options.length > 3,
        "El editor no cargó la ciudad ampliada",
      );
      find("student-edit").click();
      await waitFor(() => find("student-tool-plant"), "No se abrieron las herramientas de edición");
      await window.__TAURI__.core.invoke("resultado_prueba", { error: null });
    } catch (error) {
      await window.__TAURI__.core.invoke("resultado_prueba", { error: String(error) });
    }
  }

  window.addEventListener("DOMContentLoaded", () => void run(), { once: true });
})();
