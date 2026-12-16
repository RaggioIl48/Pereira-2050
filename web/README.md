# Pereira 2050 · Aplicación web instalable

## Editor completo para esta plataforma

Esta aplicación abre la ciudad ampliada con la interfaz y las herramientas de `main`. Incluye recorridos, tráfico, edición urbana, guardado de propuestas y comparación con la ciudad de referencia.

## Abrir e instalar

Con Node.js 24:

```sh
npm ci
npm run web:build
npm run web:preview
```

Abre http://127.0.0.1:4175/ en Chrome o Edge y usa la opción de instalación del navegador. Funciona en Windows, macOS y Linux con WebGL 2. Para alojarla, sirve `web/dist/` desde la raíz de un sitio HTTPS.

La primera visita descarga el editor, el mapa y los recursos gráficos. Una vez que el navegador termina de guardar los recursos, el editor vuelve a abrir sin conexión en el mismo perfil. Las propuestas se guardan en ese perfil. Usa la opción de descargar la propuesta para conservar un archivo independiente.

`npm run web:test` comprueba la instalación y que la ciudad ampliada y las herramientas abren sin conexión.
