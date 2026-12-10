# Pereira 2050 · Tauri alfa

Aplicación de escritorio en español para explorar la Plaza de Bolívar y sus alrededores. El mapa viene incluido y abre sin conexión desde el primer inicio.

## Instalar

En [GitHub Actions](https://github.com/RaggioIl48/Pereira-2050/actions/workflows/tauri-alpha.yml), abre una ejecución exitosa de la rama `tauri-alpha` y descarga el archivo de tu plataforma en **Artifacts**.

| Equipo | Archivo |
| --- | --- |
| Windows x64 | Ejecuta el instalador `.exe`. Windows utiliza Microsoft Edge WebView2. Si falta, el instalador puede necesitar internet para descargarlo. |
| macOS | Abre el `.dmg` universal y arrastra **Pereira 2050** a Aplicaciones. El paquete contiene los ejecutables para Apple Silicon e Intel. |
| Ubuntu o Debian x64 | Instala el paquete `.deb` con el instalador de tu sistema. Usa WebKitGTK 4.1. |

Es una compilación alfa. Windows y macOS pueden mostrar un aviso de firma al abrirla.

## Explorar

Arrastra para girar, usa el botón derecho para desplazar y la rueda para acercar. **Volver a la plaza** restablece la vista. En **Ajustes** puedes elegir la calidad de imagen y la distancia de detalle. Al desplazar la vista, la aplicación libera la geometría de los sectores lejanos. El relieve base permanece visible y los ajustes se guardan en el equipo.

## Compilar y comprobar

Desde la raíz del repositorio, con Node.js 24, Rust estable y los [requisitos de Tauri para tu sistema](https://v2.tauri.app/start/prerequisites/):

```sh
npm ci
npm --prefix src-tauri ci
npm run tauri:build -- --bundles <formato>
```

Usa `nsis` en Windows, `dmg` en macOS o `deb` en Ubuntu. Los instaladores se guardan en `src-tauri/target/release/bundle/`. Para generar un ejecutable sin instalador usa `npm run tauri:build -- --no-bundle`.

La prueba `npm run tauri:test -- <ruta-al-ejecutable>` verifica la carga local, la persistencia de ajustes y la liberación de memoria gráfica directamente en el webview de Tauri. Consulta [las fuentes del mapa](../ATRIBUCIONES.md).
