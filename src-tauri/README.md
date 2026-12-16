# Pereira 2050 · Tauri alfa

Editor urbano 3D en español con el mapa ampliado y las herramientas de `main`. Incluye recorridos, edición de calles y edificios, guardado de propuestas y comparación. El mapa viene en el paquete y abre sin internet desde el primer inicio.

## Instalar

En [GitHub Actions](https://github.com/RaggioIl48/Pereira-2050/actions/workflows/tauri-alpha.yml), abre una ejecución exitosa de la rama `tauri-alpha` y descarga el archivo de tu plataforma en **Artifacts**.

| Equipo | Archivo |
| --- | --- |
| Windows x64 | Ejecuta el instalador `.exe`. Windows utiliza Microsoft Edge WebView2. Si falta, el instalador puede necesitar internet para descargarlo. |
| macOS | Abre el `.dmg` universal y arrastra **Pereira 2050** a Aplicaciones. El paquete contiene los ejecutables para Apple Silicon e Intel. |
| Ubuntu o Debian x64 | Instala el paquete `.deb` con el instalador de tu sistema. Usa WebKitGTK 4.1. |

Es una compilación alfa. Windows y macOS pueden mostrar un aviso de firma al abrirla.

## Explorar y editar

Usa **Ir a un lugar** para recorrer la ciudad. Selecciona **Editar mi propuesta** para abrir las herramientas. Los ajustes gráficos y las funciones de edición son los mismos que en el editor de `main`.

## Compilar y comprobar

Desde la raíz del repositorio, con Node.js 24, Rust estable y los [requisitos de Tauri para tu sistema](https://v2.tauri.app/start/prerequisites/):

```sh
npm ci
npm --prefix src-tauri ci
npm run tauri:build -- --bundles <formato>
```

Usa `nsis` en Windows, `dmg` en macOS o `deb` en Ubuntu. Los instaladores se guardan en `src-tauri/target/release/bundle/`. Para generar un ejecutable sin instalador usa `npm run tauri:build -- --no-bundle`.

La prueba `npm run tauri:test -- <ruta-al-ejecutable>` verifica la carga de la ciudad ampliada y la apertura de las herramientas de edición directamente en el webview de Tauri. Consulta [las fuentes del mapa](../ATRIBUCIONES.md).
