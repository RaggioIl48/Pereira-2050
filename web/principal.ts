import "./estilos.css";
import zonaUrl from "./zona.json?url";
import { createScene, type ZoneData } from "./escena";

const mount = document.querySelector<HTMLElement>("#escena")!;
const status = document.querySelector<HTMLParagraphElement>("#estado")!;
const sectors = document.querySelector<HTMLParagraphElement>("#sectores")!;
const quality = document.querySelector<HTMLSelectElement>("#calidad")!;
const distance = document.querySelector<HTMLSelectElement>("#distancia")!;
const reset = document.querySelector<HTMLButtonElement>("#centrar")!;
const install = document.querySelector<HTMLButtonElement>("#instalar")!;
const installHelp = document.querySelector<HTMLDialogElement>("#ayuda-instalar")!;
const installText = document.querySelector<HTMLParagraphElement>("#texto-instalar")!;

const distances = new Map([["cerca", 150], ["media", 240], ["lejos", 380]]);
const resolutions = new Map([["baja", 0.8], ["media", 1.25], ["alta", 1.75]]);
const desktop = import.meta.env.MODE === "electron";
const settingsKey = "pereira2050-web-ajustes";
let scene: ReturnType<typeof createScene> | undefined;
let sceneReady = false;
let offlineReady = desktop;

function refreshStatus() {
  if (sceneReady) status.textContent = offlineReady ? "Disponible sin conexión" : "Zona lista";
}

try {
  const saved = JSON.parse(localStorage.getItem(settingsKey) ?? "{}");
  if (resolutions.has(saved.quality)) quality.value = saved.quality;
  if (distances.has(saved.distance)) distance.value = saved.distance;
} catch {
  // Se puede explorar la zona aunque el navegador limite el almacenamiento.
}

function applySettings() {
  scene?.setSettings(distances.get(distance.value) ?? 240, resolutions.get(quality.value) ?? 1.25);
}

function saveSettings() {
  applySettings();
  try {
    localStorage.setItem(settingsKey, JSON.stringify({ quality: quality.value, distance: distance.value }));
  } catch {
    // Los ajustes siguen vigentes hasta cerrar la ventana.
  }
}

quality.addEventListener("change", saveSettings);
distance.addEventListener("change", saveSettings);
reset.addEventListener("click", () => scene?.reset());

async function loadZone() {
  try {
    const response = await fetch(zonaUrl);
    if (!response.ok) throw new Error("No se pudo cargar la zona de Pereira.");
    const data: ZoneData = await response.json();
    scene = createScene(mount, data, (active, total) => {
      const message = active + " de " + total + " sectores con detalle";
      if (sectors.textContent !== message) sectors.textContent = message;
    });
    applySettings();
    sceneReady = true;
    refreshStatus();
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : "No se pudo abrir la escena 3D.";
  }
}

interface InstallPrompt extends Event {
  prompt(): Promise<unknown>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let installPrompt: InstallPrompt | undefined;
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event as InstallPrompt;
});
window.addEventListener("appinstalled", () => {
  installPrompt = undefined;
  install.hidden = true;
});
install.hidden = desktop || window.matchMedia("(display-mode: standalone)").matches;

install.addEventListener("click", async () => {
  if (installPrompt) {
    const prompt = installPrompt;
    installPrompt = undefined;
    try {
      await prompt.prompt();
      if ((await prompt.userChoice).outcome === "accepted") install.hidden = true;
      return;
    } catch {
      // Muestra las instrucciones del navegador si no se abre el aviso.
    }
  }
  installText.textContent = import.meta.env.PROD
    ? "En Chrome o Edge, busca el icono de instalación en la barra de direcciones o la opción «Instalar» en el menú. En Safari para Mac, usa Archivo → Añadir al Dock."
    : "Para probar la instalación, compila la aplicación y ábrela con el servidor de vista previa indicado en el README.";
  installHelp.showModal();
});

if (!desktop && import.meta.env.PROD && "serviceWorker" in navigator) {
  const worker = new URL("./sw.js", document.baseURI);
  navigator.serviceWorker.register(worker)
    .then(() => navigator.serviceWorker.ready)
    .then(() => {
      offlineReady = true;
      refreshStatus();
    })
    .catch(() => {
      // La vista en línea sigue disponible si el navegador no permite preparar una copia local.
    });
}

void loadZone();
