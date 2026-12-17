const { app, BrowserWindow, dialog, Menu, protocol, shell } = require("electron");
const { readFile } = require("node:fs/promises");
const path = require("node:path");

const appUrl = "app://pereira/";
const comprobar = process.argv.includes("--comprobar");
const creditsUrl = "https://www.openstreetmap.org/copyright";
const renderer = app.isPackaged
  ? path.join(process.resourcesPath, "mapa")
  : path.join(__dirname, "../web/dist-electron");
const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".bin": "application/octet-stream",
  ".hdr": "application/octet-stream",
  ".glb": "model/gltf-binary",
};
const topLevelFiles = new Set(["index.html", "icon-192.png", "icon-512.png"]);
const csp = "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'";

app.setName("Pereira 2050");
protocol.registerSchemesAsPrivileged([{
  scheme: "app",
  privileges: { standard: true, secure: true, supportFetchAPI: true },
}]);

async function getResource(request) {
  const { host, pathname } = new URL(request.url);
  if (request.method !== "GET" || host !== "pereira") return new Response(null, { status: 404 });
  let resource;
  try {
    resource = pathname === "/" ? "index.html" : decodeURIComponent(pathname.slice(1));
  } catch {
    return new Response(null, { status: 400 });
  }
  const segments = resource.split("/");
  const allowed = topLevelFiles.has(resource) ||
    (["assets", "data", "models", "textures"].includes(segments[0]) && segments.length > 1);
  const contentType = contentTypes[path.extname(resource)];
  if (!allowed || !contentType || segments.some((part) => !part || part === "." || part === ".." || /[\\:\0]/.test(part))) {
    return new Response(null, { status: 404 });
  }
  try {
    const bytes = await readFile(path.join(renderer, ...segments));
    return new Response(bytes, {
      headers: {
        "Content-Type": contentType,
        "Content-Security-Policy": csp,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}

async function openMap() {
  const window = new BrowserWindow({
    title: "Pereira 2050 · Editor urbano 3D",
    width: 1160,
    height: 800,
    minWidth: 640,
    minHeight: 520,
    autoHideMenuBar: process.platform !== "darwin",
    backgroundColor: "#172b28",
    icon: path.join(renderer, "icon-512.png"),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event, url) => {
    const target = new URL(url);
    if (target.protocol === "app:" && target.host === "pereira" && target.pathname === "/") return;
    event.preventDefault();
    if (url === creditsUrl) void shell.openExternal(creditsUrl);
  });
  if (comprobar || process.argv.includes("--sin-conexion")) {
    window.webContents.session.webRequest.onBeforeRequest(
      { urls: ["http://*/*", "https://*/*"] },
      (_details, respond) => respond({ cancel: true }),
    );
  }
  await window.loadURL(appUrl);
  if (comprobar) {
    const result = await window.webContents.executeJavaScript(`
      (async () => {
        const find = (name) => document.querySelector('[data-testid="' + name + '"]');
        const deadline = performance.now() + 80_000;
        while (performance.now() < deadline) {
          const error = find("world-error");
          if (error) return error.textContent;
          if (!find("world-loading") && document.querySelector("canvas") &&
              find("student-places")?.options.length > 3) {
            find("student-edit").click();
            await new Promise((resolve) => requestAnimationFrame(resolve));
            return find("student-tool-plant") ? null : "No se abrieron las herramientas";
          }
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
        return "La ciudad ampliada no terminó de cargar";
      })()
    `);
    if (result) throw new Error(result);
    console.log("Editor verificado: mapa ampliado local y herramientas de edición");
    app.exit(42);
  }
}

function showStartupError(error) {
  if (comprobar) {
    console.error(error);
    app.exit(1);
    return;
  }
  dialog.showErrorBox("No se pudo abrir Pereira 2050", error.message);
  app.quit();
}

app.whenReady().then(async () => {
  protocol.handle("app", getResource);
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {
      label: "Pereira 2050",
      submenu: [
        { role: "resetZoom", label: "Tamaño original" },
        { role: "togglefullscreen", label: "Pantalla completa" },
        { type: "separator" },
        { role: "quit", label: "Salir" },
      ],
    },
  ]));
  await openMap();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) void openMap().catch(showStartupError);
  });
}).catch(showStartupError);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
