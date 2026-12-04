# Pereira 2050 · Editor urbano 3D

Pereira 2050 es una maqueta educativa e interactiva de Pereira, Colombia. Permite recorrer la ciudad en 3D y ensayar propuestas urbanas modificando calles, edificios y elementos del espacio público. La edición estudiantil incluye terreno, datos geográficos, modelos y texturas para explorar la ciudad desde el navegador.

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

La edición instalada procede de la integración `d0f48e32b0dfd9ff5c00c961204d1d692029067c`.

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

## Entregar tu trabajo

Antes de editar, crea una rama propia desde `main`. Si Git pide nombre y correo, configúralos en esta carpeta con `git config user.name "Tu nombre"` y `git config user.email "tu-correo"`.

```sh
git switch -c estudiante/mejoras-urbanas
```

Para cada cambio, revisa `git status`, selecciona tus archivos con `git add` y crea un commit. Al terminar, exporta los commits de tu rama como un parche.

```sh
git format-patch --binary --stdout main..HEAD > ../mejoras-pereira-2050.patch
```

Envía el parche y un resumen breve de lo que cambiaste y probaste. El coordinador podrá revisar y aplicar tus commits en una rama propia. Si trabajaste dentro del simulador, descarga también tu propuesta desde el editor. Es un archivo distinto del parche.

Consulta [Atribuciones](ATRIBUCIONES.md) para las fuentes y licencias de los recursos.
