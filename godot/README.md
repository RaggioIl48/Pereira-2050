# Pereira 2050 · Godot alfa

Editor nativo de escritorio en español construido con Godot. Usa el mapa ampliado de `main` y una interfaz con barra superior, navegación y herramientas a la izquierda, e inspector a la derecha.

## Descargar y abrir

En [GitHub Actions](https://github.com/RaggioIl48/Pereira-2050/actions/workflows/godot-alpha.yml), abre una ejecución exitosa de la rama `godot-alpha` y descarga el archivo de tu sistema en **Artifacts**.

| Equipo | Cómo abrir |
| --- | --- |
| Windows x64 | Extrae el archivo y abre `Pereira2050.exe`. |
| macOS, Apple Silicon o Intel | Extrae `Pereira2050.zip` y arrastra **Pereira 2050.app** a Aplicaciones. |
| Linux x64 | Extrae `Pereira2050-linux.tar.gz` y ejecuta `Pereira2050.x86_64`. El archivo conserva el permiso de ejecución. |

La aplicación incluye la zona y abre sin internet desde el primer inicio. Los paquetes alfa usan firma ad hoc en macOS y están sin firma de distribuidor en Windows. El sistema operativo puede pedir confirmación para abrirlos.

## Explorar y ajustar

Arrastra para girar, usa el botón derecho para desplazar y la rueda para acercarte. **Ir a un lugar** permite saltar entre la Plaza de Bolívar, Cuba, el aeropuerto y otros puntos. **Ajustes** ofrece calidad Baja, Media y Alta, y una distancia de detalle Corta, Media o Larga.

La aplicación construye las mallas de edificios y calles de los sectores cercanos al punto que estás mirando. Al alejarse un sector, elimina su malla y libera los recursos. El relieve base continúa visible. Los ajustes se guardan en el equipo.

## Editar y guardar

Activa **Editar mi propuesta** para seleccionar edificios o calles, cambiar su altura o anchura, demoler elementos y plantar árboles. Puedes deshacer y rehacer cambios, comparar con la ciudad de referencia y guardar la propuesta localmente.

La escena nativa usa geometría simplificada. El editor web conserva funciones que todavía no se han portado, entre ellas el tráfico, la conducción y el intercambio de archivos de propuesta.

## Abrir el proyecto

Instala [Godot 4.7.2 estándar](https://godotengine.org/download/archive/4.7.2-stable/) y Python 3. Desde la raíz del repositorio, ejecuta `python3 godot/preparar.py`. Después abre `godot/project.godot` con Godot y pulsa Ejecutar.

La preparación convierte la ciudad ampliada, el relieve y los destinos de `main` al formato nativo y copia el icono compartido. Para exportar, instala las plantillas oficiales de Godot 4.7.2 y usa uno de los perfiles de `export_presets.cfg`. La prueba `python3 godot/probar.py <ejecutable>` comprueba la cámara, los ajustes guardados, el dibujo de la escena y que las mallas lejanas se liberan.

Consulta [las atribuciones](../ATRIBUCIONES.md) de OpenStreetMap y Mapzen. La geometría y las alturas son aproximadas.
