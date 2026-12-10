# Pereira 2050 · Aplicación web

Prototipo de escritorio en español para explorar un recorte de 720 × 720 metros alrededor de la Plaza de Bolívar. Funciona con Chrome o Edge en Windows, macOS y Linux con WebGL 2. Usa la aplicación instalada o una pestaña del navegador.

## Abrir e instalar

Desde la raíz del repositorio, con Node.js 24:

```sh
npm ci
npm run web:build
npm run web:preview
```

Abre http://127.0.0.1:4175/ y pulsa **Instalar**. También se puede instalar desde el menú de Chrome o Edge. La primera apertura necesita acceso al servidor. Cuando el mapa indique **Disponible sin conexión**, podrás volver a abrir la zona sin conexión con el mismo perfil del navegador.

Para compartir la aplicación en la red, sirve el contenido de `web/dist/` mediante HTTPS. No se requiere un servidor de aplicación ni una cuenta de usuario. Para desarrollo, usa `npm run web:dev`.

## Explorar la zona

Arrastra para girar, arrastra con el botón derecho para desplazar y usa la rueda para acercarte. **Volver a la plaza** recupera la vista inicial. En **Ajustes**, la calidad cambia la resolución del mapa y la distancia determina cuántos sectores tienen edificios y calles detalladas. Al alejarse del punto que estás mirando, se libera la geometría de los sectores lejanos. El relieve básico de la zona sigue visible. Los ajustes se conservan en el navegador.

## Pruebas y datos

```sh
npx playwright install chromium
npm run web:build
npm run web:test
```

Las pruebas comprueban la carga de la escena, la liberación de geometría, que Chromium reconoce la instalación y que la zona vuelve a abrir sin conexión. El flujo de GitHub Actions define una ejecución en Windows, macOS y Linux.

El recorte usa los datos de OpenStreetMap y el relieve Mapzen ya incluidos en el repositorio. Ejecuta `node web/scripts/generar-zona.mjs` para regenerarlo a partir de esos datos. Consulta [las atribuciones](../ATRIBUCIONES.md). La geometría y las alturas son aproximadas.
