# Pereira 2050 · Electron alfa

Aplicación de escritorio en español para explorar la Plaza de Bolívar y sus alrededores. El mapa viene dentro del instalador y abre sin internet desde el primer inicio.

## Descargar e instalar

Abre la [ejecución de Electron alfa en GitHub Actions](https://github.com/RaggioIl48/Pereira-2050/actions/workflows/electron-alpha.yml) y elige una compilación exitosa de la rama `electron-alpha`. En **Artifacts** descarga el archivo de tu plataforma y extrae su contenido.

| Equipo | Archivo |
| --- | --- |
| Windows x64 | Ejecuta el instalador `.exe`. |
| Mac con Apple Silicon o Intel | Abre el `.dmg` de tu procesador y arrastra **Pereira 2050** a Aplicaciones. |
| Ubuntu o Debian x64 | Abre el `.deb` con el instalador de paquetes o instálalo con `sudo apt install ./<archivo>.deb`, usando el nombre del archivo descargado. |

GitHub Actions prueba la ejecución en Windows, Ubuntu y macOS con Apple Silicon. Para Mac Intel comprueba la arquitectura y la firma del paquete. Probamos ese ejecutable por separado con Rosetta en un Mac físico. Los instaladores son compilaciones de prueba con firma ad hoc en macOS y sin firma de distribuidor en Windows. El sistema operativo puede mostrar un aviso al abrirlos.

## Explorar y ajustar

Arrastra para girar, arrastra con el botón derecho para desplazar y usa la rueda para acercarte. **Volver a la plaza** restablece la vista. En **Ajustes**, puedes cambiar la calidad de imagen y la distancia de detalle. Al alejar un sector del punto que estás mirando, la aplicación libera de la memoria gráfica su geometría de edificios y calles. El relieve permanece visible y los ajustes se guardan en el equipo.

## Ejecutar desde el código

En la raíz del repositorio, con Node.js 24:

```sh
npm ci
npm --prefix electron ci
npm run electron:start
```

Para generar el instalador de tu sistema, ejecuta `npm run electron:package`. Se guarda en `electron/dist/`. Para ejecutar las pruebas de desarrollo, usa `npm run electron:build` y luego `npm run electron:test` en un entorno gráfico. En Linux sin escritorio se puede usar `xvfb-run -a npm run electron:test`.

Electron comparte el mapa con [el prototipo instalable en navegador](../web/README.md). Consulta [las fuentes del mapa y el relieve](../ATRIBUCIONES.md).
