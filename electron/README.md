# Pereira 2050 · Electron alfa

Editor urbano 3D en español con el mapa ampliado y las herramientas de `Alpha-1` (95dd4af). Incluye recorridos, edición de calles y edificios, guardado de propuestas y comparación. El mapa viene en el paquete y abre sin internet desde el primer inicio.

## Ciudad y detalle

Desde 0.1.0-alpha.3, Electron abre **Ciudad completa** con la navegación y el detalle automático de Alpha-1. La distancia depende de la cámara y la niebla. También puedes seleccionar 300, 600 o 1000 m para limitar el detalle. El contador de FPS sigue en el encabezado.

Cada zona conserva sus propias propuestas. Si trabajabas con la vista inicial anterior, selecciona **Zona → 3000 m** para volver a tus datos. Guarda antes de cambiar de zona o distancia porque el editor se recarga.

## Descargar e instalar

Abre la [ejecución de Electron alfa en GitHub Actions](https://github.com/RaggioIl48/Pereira-2050/actions/workflows/electron-alpha.yml) y elige una compilación exitosa de la rama `electron-alpha`. En **Artifacts** descarga el archivo de tu plataforma y extrae su contenido.

| Equipo | Archivo |
| --- | --- |
| Windows x64 | Ejecuta el instalador `.exe`. |
| Mac con Apple Silicon o Intel | Abre el `.dmg` de tu procesador y arrastra **Pereira 2050** a Aplicaciones. |
| Ubuntu o Debian x64 | Abre el `.deb` con el instalador de paquetes o instálalo con `sudo apt install ./<archivo>.deb`, usando el nombre del archivo descargado. |

GitHub Actions prueba la ejecución en Windows, Ubuntu y macOS con Apple Silicon. Para Mac Intel comprueba la arquitectura y la firma del paquete. Probamos ese ejecutable por separado con Rosetta en un Mac físico. Los instaladores son compilaciones de prueba con firma ad hoc en macOS y sin firma de distribuidor en Windows. El sistema operativo puede mostrar un aviso al abrirlos.

## Explorar y editar

Usa **Ir a un lugar** para recorrer la ciudad. Selecciona **Editar mi propuesta** para abrir las herramientas. Los ajustes gráficos y las funciones de edición son los mismos que en el editor de `main`.

## Ejecutar desde el código

En la raíz del repositorio, con Node.js 24:

```sh
npm ci
npm --prefix electron ci
npm run electron:start
```

Para generar el instalador de tu sistema, ejecuta `npm run electron:package`. Se guarda en `electron/dist/`. Para ejecutar las pruebas de desarrollo, usa `npm run electron:build` y luego `npm run electron:test` en un entorno gráfico. En Linux sin escritorio se puede usar `xvfb-run -a npm run electron:test`.

Consulta [las fuentes del mapa y el relieve](../ATRIBUCIONES.md).

## Edificios de Alpha-1

En la rama Alpha-1, la acción «Enviar edificios a Electron» actualiza electron-alpha al cambiar los edificios o sus modelos. Alpha-1 controla las altas, modificaciones y bajas de los edificios del mapa base, los sectores orientales y Pinares–Álamos. Se conservan las calles del mapa existente y las propuestas locales. El mapa histórico pereira-centro no forma parte de la ciudad activa.

Para repetir la sincronización en una copia limpia de electron-alpha, ejecuta desde la raíz:

    git fetch origin +refs/heads/Alpha-1:refs/remotes/origin/Alpha-1
    node electron/sincronizar-edificios.mjs
    npm run electron:build

Elige **Zona → Ciudad completa** para acceder a todos los edificios. Las zonas pequeñas incluyen edificios cuya planta cabe por completo en sus límites. Para actualizar una instalación anterior, genera e instala un paquete nuevo desde electron-alpha. La sincronización de datos no publica instaladores.
