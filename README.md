# Pereira 2050 · Editor urbano 3D

Pereira 2050 es una maqueta educativa e interactiva de Pereira, Colombia. Permite recorrer la ciudad en 3D y ensayar propuestas urbanas modificando calles, edificios y elementos del espacio público. El proyecto incluye terreno, datos geográficos, modelos y texturas para explorar la ciudad desde el navegador.

## Diferencias entre las versiones

**Esta rama contiene el editor urbano completo y es la referencia de las aplicaciones.** Las versiones web, Electron y Tauri usan directamente la misma escena, interfaz y herramientas.

| Rama | Qué incluye | Cómo se usa |
| --- | --- | --- |
| [`main`](https://github.com/RaggioIl48/Pereira-2050/tree/main) | Editor urbano completo en React y Three.js. | Navegador con WebGL 2. |
| [`aplicacion-web`](https://github.com/RaggioIl48/Pereira-2050/tree/aplicacion-web) | El editor completo con recursos guardados para abrir sin conexión tras la primera descarga. | Instalable desde Chrome o Edge en Windows, macOS y Linux. |
| [`electron-alpha`](https://github.com/RaggioIl48/Pereira-2050/tree/electron-alpha) | El editor completo empaquetado con Chromium y el mapa local. | Instaladores para Windows x64, macOS Intel y Apple Silicon, y Ubuntu/Debian x64. |
| [`tauri-alpha`](https://github.com/RaggioIl48/Pereira-2050/tree/tauri-alpha) | El editor completo con el visor web del sistema y el mapa local. | Instaladores para Windows x64, macOS universal y Ubuntu/Debian x64. |
| [`godot-alpha`](https://github.com/RaggioIl48/Pereira-2050/tree/godot-alpha) | Escena nativa con el mapa ampliado, edición básica, comparación y guardado local. | Ejecutables para Windows x64, macOS universal y Linux x64. |

## Ejecutar en tu equipo

Necesitas Git, Node.js 24 con npm y un navegador compatible con WebGL 2. Si ya tienes una copia del proyecto, abre una terminal en la carpeta que contiene `package.json` y empieza con `npm ci`.

```sh
git clone https://github.com/RaggioIl48/Pereira-2050.git
cd Pereira-2050
npm ci
npm run dev -- --host 127.0.0.1 --strictPort
```

Abre <http://127.0.0.1:5173/>. Los datos incluidos permiten iniciar la aplicación sin reconstruir el mapa. Para detener el servidor, pulsa `Ctrl+C` en la terminal.

## Explorar y editar

1. Usa **Ir a un lugar** para visitar la Plaza de Bolívar, Circunvalar o Gobernación.
2. Selecciona **Editar mi propuesta** para modificar la maqueta. Abre **Más opciones → Abrir herramientas avanzadas** para acceder a la edición detallada.
3. Usa **Guardar propuesta** para conservar tus cambios y descarga el archivo de propuesta desde el editor si necesitas compartirlo.

Esta implementación se basa en la integración `d0f48e32b0dfd9ff5c00c961204d1d692029067c`.

## Estructura del proyecto

| Archivo o carpeta | Para qué sirve |
| --- | --- |
| [`src/`](src/) | Código del editor, la escena 3D, la simulación y el guardado de propuestas. |
| [`public/`](public/) | Datos del mapa y del relieve, modelos 3D y texturas que carga el navegador. |
| [`scripts/`](scripts/) | Herramientas para preparar los datos geográficos y generar recursos del simulador. |
| [`tests/`](tests/) | Pruebas unitarias, de integración y de navegación con Playwright. |
| [`docs/`](docs/) | Notas técnicas sobre la maqueta y referencias visuales de sectores de Pereira. |
| [`README.md`](README.md) | Guía para instalar, usar y modificar el proyecto. |
| [`ATRIBUCIONES.md`](ATRIBUCIONES.md) | Fuentes, créditos y licencias de los datos y recursos visuales. |
| [`LICENSE`](LICENSE) | Texto de la licencia MIT del repositorio. |
| [`index.html`](index.html) | Página de entrada donde se monta el editor. |
| [`package.json`](package.json) | Dependencias y comandos de instalación, desarrollo, compilación y pruebas. |
| [`package-lock.json`](package-lock.json) | Versiones exactas de las dependencias que instala `npm ci`. |
| [`vite.config.ts`](vite.config.ts) | Configuración del servidor de desarrollo y de Vite para React. |
| [`tsconfig.json`](tsconfig.json) | Opciones de TypeScript para el código de la aplicación. |
| [`tsconfig.node.json`](tsconfig.node.json) | Opciones de TypeScript para la configuración de Vite. |
| [`vitest.config.ts`](vitest.config.ts) | Configuración de las pruebas unitarias y de integración. |
| [`playwright.config.ts`](playwright.config.ts) | Configuración de las pruebas en un navegador. |
| [`eslint.config.js`](eslint.config.js) | Reglas de revisión automática del código. |
| [`.prettierrc`](.prettierrc) | Preferencias de formato del código. |
| [`.gitignore`](.gitignore) | Archivos locales o generados que Git omite, como `node_modules/` y `dist/`. |

## Archivos que vas a editar

| Tarea | Punto de entrada |
| --- | --- |
| Crear y modificar calles | `src/domain/commands/roads.ts`, `src/scene/RoadEditing.tsx` |
| Dibujar calzadas, resolver cruces y conectar vías | `src/domain/geometry/roadMesh.ts`, `roadSurface.ts` y `roadSeams.ts` en la misma carpeta, `src/scene/RoadsLayer.tsx`, `src/domain/graph/roadGraph.ts` |
| Ajustar Circunvalar y Gobernación | `src/domain/world/circunvalarContinuation.ts`, `streetGrades.ts` y `gobernacionSector.ts` en la misma carpeta |
| Edificios y elementos urbanos | `src/scene/BuildingsLayer.tsx`, `src/scene/UrbanElementsPreview.tsx`, `public/models/` y `public/textures/` |
| Datos GIS y generadores | `public/data/`, `scripts/build-pereira-data.ts` y `scripts/osm/` |

Puedes regenerar los tres sectores orientales con los datos de prueba incluidos. Por ejemplo, en una copia de trabajo ejecuta `npx --no-install vite-node scripts/osm/generate-sector.ts scripts/osm/fixtures/oriente`. El comando vuelve a escribir los archivos de ese sector. `PEREIRA_DATASET=expanded npm run data:build` reconstruye el mapa ampliado desde servicios públicos y puede traer datos más recientes. Para desarrollar con la ciudad incluida basta con iniciar Vite.

## Probar los cambios

```sh
npm run typecheck
npm test
npm run build
```

Para probar en el navegador, detén antes el servidor manual. Playwright inicia el suyo. Instala Chromium una vez y ejecuta las pruebas de carreteras y modelos.

```sh
npx --no-install playwright install chromium
npm run test:e2e -- tests/e2e/g1-road-editing.spec.ts tests/e2e/urban-elements-preview.spec.ts
```

## Compartir cambios

Antes de editar, crea una rama propia desde `main`. Si Git pide nombre y correo, configúralos en esta carpeta con `git config user.name "Tu nombre"` y `git config user.email "tu-correo"`.

```sh
git switch -c mejoras-urbanas
```

Para cada cambio, revisa `git status`, selecciona tus archivos con `git add` y crea un commit. Al terminar, exporta los commits de tu rama como un parche.

```sh
git format-patch --binary --stdout main..HEAD > ../mejoras-pereira-2050.patch
```

Envía el parche y un resumen breve de lo que cambiaste y probaste. Quienes mantienen el proyecto pueden revisar y aplicar tus commits en una rama propia. Si trabajaste dentro del simulador, descarga también tu propuesta desde el editor. Es un archivo distinto del parche.

Consulta [Atribuciones](ATRIBUCIONES.md) para las fuentes y licencias de los recursos.
