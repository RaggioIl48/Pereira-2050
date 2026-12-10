const { app, BrowserWindow, dialog, Menu, protocol, shell } = require("electron");
const { readFile } = require("node:fs/promises");
const path = require("node:path");

const appUrl = "app://pereira/";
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
};
const staticFiles = new Set(["/index.html", "/icon-192.png", "/icon-512.png", "/manifest.webmanifest"]);
const csp = "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'";

app.setName("Pereira 2050");
protocol.registerSchemesAsPrivileged([{
  scheme: "app",
  privileges: { standard: true, secure: true, supportFetchAPI: true },
}]);

async function getResource(request) {
  const { host, pathname } = new URL(request.url);
  if (request.method !== "GET" || host !== "pereira") return new Response(null, { status: 404 });
  const resource = pathname === "/" ? "/index.html" : pathname;
  if (!staticFiles.has(resource) && !/^\/assets\/[\w-]+\.(?:css|js|json)$/.test(resource)) {
    return new Response(null, { status: 404 });
  }

  try {
    const bytes = await readFile(path.join(renderer, resource.slice(1)));
    return new Response(bytes, {
      headers: {
        "Content-Type": contentTypes[path.extname(resource)],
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
    title: "Pereira 2050 · Plaza de Bolívar",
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
    event.preventDefault();
    if (url === creditsUrl) void shell.openExternal(creditsUrl);
  });
  await window.loadURL(appUrl);
}

function showStartupError(error) {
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
