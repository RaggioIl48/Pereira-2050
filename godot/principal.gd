extends Node3D

const Geometria = preload("res://geometria.gd")
const DISTANCIAS := [300.0, 600.0, 1000.0]
const RESOLUCIONES := [0.7, 1.0, 1.35]
const ARCHIVO_AJUSTES := "user://ajustes.cfg"
const ARCHIVO_PROPUESTA := "user://propuesta-nativa.cfg"

var lado := 3000
var intercambio := FileDialog.new()
var fps := Label.new()
var modo := 0
var velocidad := 0.0
var trafico := Node3D.new()
var rutas: Array = []
var geometria: RefCounted
var sectores_activos: Dictionary = {}
var camara := Camera3D.new()
var foco := Vector2.ZERO
var giro := 0.696
var inclinacion := 0.75
var zoom := 282.0
var calidad := 1
var distancia := 1
var contador := Label.new()
var estado := Label.new()
var selector_calidad := OptionButton.new()
var selector_distancia := OptionButton.new()
var comprobar := false
var liberados := 0
var lugares: Array = []
var cambios: Dictionary = {}
var pasado: Array[Dictionary] = []
var futuro: Array[Dictionary] = []
var seleccionado: Dictionary = {}
var herramienta := "seleccionar"
var editando := false
var referencia := false
var clic_inicial := Vector2.ZERO
var panel_editor := VBoxContainer.new()
var inspector := PanelContainer.new()
var detalle := Label.new()
var dimension := SpinBox.new()
var bosque := Node3D.new()
var boton_editar: Button


func _ready() -> void:
	comprobar = "--comprobar" in OS.get_cmdline_user_args()
	lado = int(get_tree().get_meta("lado", 3000))
	var contenido := FileAccess.get_file_as_string("res://zona-%d.json" % lado)
	var datos = JSON.parse_string(contenido)
	if not datos is Dictionary:
		push_error("No se pudo leer la zona de Pereira.")
		get_tree().quit(1)
		return
	geometria = Geometria.new(datos)
	lugares = datos.places
	add_child(bosque)
	add_child(trafico)
	preparar_trafico(datos.roads)
	cargar_propuesta()
	Engine.max_fps = 60
	add_child(geometria.crear_terreno())
	add_child(camara)
	camara.fov = 45
	camara.far = 13000
	iluminar()
	cargar_ajustes()
	crear_interfaz()
	aplicar_calidad()
	actualizar_vista()
	aplicar_propuesta()
	if comprobar:
		call_deferred("comprobar_prototipo")


func iluminar() -> void:
	var entorno := WorldEnvironment.new()
	entorno.environment = Environment.new()
	entorno.environment.background_mode = Environment.BG_COLOR
	entorno.environment.background_color = Color("#dce5cb")
	entorno.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	entorno.environment.ambient_light_color = Color("#e2ecd6")
	entorno.environment.ambient_light_energy = 0.7
	add_child(entorno)
	var sol := DirectionalLight3D.new()
	sol.rotation_degrees = Vector3(-55, -35, 0)
	sol.light_color = Color("#fff6dd")
	sol.light_energy = 1.25
	sol.shadow_enabled = false
	add_child(sol)


func cargar_ajustes() -> void:
	var archivo := ConfigFile.new()
	if archivo.load(ARCHIVO_AJUSTES) == OK:
		calidad = clampi(int(archivo.get_value("imagen", "calidad", 1)), 0, 2)
		distancia = clampi(int(archivo.get_value("imagen", "distancia", 1)), 0, 2)


func guardar_ajustes() -> void:
	var archivo := ConfigFile.new()
	archivo.set_value("imagen", "calidad", calidad)
	archivo.set_value("imagen", "distancia", distancia)
	if archivo.save(ARCHIVO_AJUSTES) != OK:
		estado.text = "No se pudieron guardar los ajustes."


func aplicar_calidad() -> void:
	get_viewport().scaling_3d_scale = RESOLUCIONES[calidad]
	get_viewport().msaa_3d = Viewport.MSAA_2X if calidad == 2 else Viewport.MSAA_DISABLED


func cambiar_calidad(indice: int) -> void:
	calidad = indice
	aplicar_calidad()
	guardar_ajustes()


func cambiar_distancia(indice: int) -> void:
	distancia = indice
	actualizar_sectores()
	guardar_ajustes()


func actualizar_sectores() -> void:
	for celda: Vector2i in geometria.sectores:
		var metros: float = geometria.distancia(celda, foco)
		var cerca: bool = metros <= DISTANCIAS[distancia] * 2
		var lejano: bool = metros > DISTANCIAS[distancia]
		if cerca and sectores_activos.has(celda) and sectores_activos[celda].get_meta("lejano") != lejano:
			sectores_activos[celda].free()
			sectores_activos.erase(celda)
		if cerca and not sectores_activos.has(celda):
			var sector: MeshInstance3D = geometria.crear_sector(celda, lejano)
			sector.set_meta("lejano", lejano)
			sectores_activos[celda] = sector
			add_child(sector)
		elif not cerca and sectores_activos.has(celda):
			var sector: MeshInstance3D = sectores_activos[celda]
			remove_child(sector)
			sector.free()
			sectores_activos.erase(celda)
			liberados += 1
	contador.text = "%d de %d sectores con detalle" % [sectores_activos.size(), geometria.sectores.size()]


func actualizar_vista() -> void:
	foco.x = clampf(foco.x, geometria.origen.x, geometria.limite.x)
	foco.y = clampf(foco.y, geometria.origen.y, geometria.limite.y)
	var objetivo := Vector3(foco.x, geometria.altura(foco.x, foco.y), foco.y)
	camara.position = objetivo + Vector3(sin(giro) * cos(inclinacion), sin(inclinacion), cos(giro) * cos(inclinacion)) * zoom
	if modo == 1:
		camara.position = objetivo + Vector3.UP * zoom
		camara.look_at(objetivo, Vector3.FORWARD)
	elif modo >= 2:
		camara.position = objetivo + Vector3.UP * (1.7 if modo == 2 else 2.3)
		camara.look_at(camara.position + Vector3(-sin(giro), -0.08, -cos(giro)))
	else:
		camara.look_at(objetivo)
	actualizar_sectores()


func volver_a_plaza() -> void:
	foco = Vector2.ZERO
	giro = 0.696
	inclinacion = 0.75
	zoom = 282
	actualizar_vista()


func _unhandled_input(evento: InputEvent) -> void:
	if evento is InputEventMouseButton and evento.button_index == MOUSE_BUTTON_LEFT:
		if evento.pressed:
			clic_inicial = evento.position
		elif editando and evento.position.distance_to(clic_inicial) < 5.0:
			editar_en(evento.position)
		return
	if evento is InputEventMouseButton and evento.pressed:
		if evento.button_index == MOUSE_BUTTON_WHEEL_UP:
			zoom = maxf(45, zoom * 0.9)
			actualizar_vista()
		elif evento.button_index == MOUSE_BUTTON_WHEEL_DOWN:
			zoom = minf(640, zoom / 0.9)
			actualizar_vista()
	elif evento is InputEventMouseMotion:
		if evento.button_mask & MOUSE_BUTTON_MASK_LEFT:
			giro -= evento.relative.x * 0.006
			inclinacion = clampf(inclinacion + evento.relative.y * 0.006, 0.18, 1.45)
			actualizar_vista()
		elif evento.button_mask & MOUSE_BUTTON_MASK_RIGHT:
			desplazar(evento.relative)


func desplazar(movimiento: Vector2) -> void:
	var escala := zoom * 0.0015
	var derecha := Vector2(cos(giro), -sin(giro))
	var adelante := Vector2(sin(giro), cos(giro))
	foco += (-derecha * movimiento.x - adelante * movimiento.y) * escala
	actualizar_vista()


func estilo(color: Color) -> StyleBoxFlat:
	var caja := StyleBoxFlat.new()
	caja.bg_color = color
	caja.corner_radius_top_left = 7
	caja.corner_radius_top_right = 7
	caja.corner_radius_bottom_left = 7
	caja.corner_radius_bottom_right = 7
	caja.content_margin_left = 16
	caja.content_margin_right = 16
	caja.content_margin_top = 12
	caja.content_margin_bottom = 12
	return caja


func etiqueta(texto: String, tamano: int = 16) -> Label:
	var label := Label.new()
	label.text = texto
	label.add_theme_font_size_override("font_size", tamano)
	return label


func boton(texto: String, accion: Callable) -> Button:
	var control := Button.new()
	control.text = texto
	control.custom_minimum_size.y = 34
	control.pressed.connect(accion)
	return control


func crear_interfaz() -> void:
	var capa := CanvasLayer.new()
	add_child(capa)
	var ui := Control.new()
	ui.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	ui.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var tema := Theme.new()
	tema.default_font_size = 16
	tema.set_color("font_color", "Label", Color("#0f172a"))
	for tipo in ["Button", "OptionButton"]:
		tema.set_stylebox("normal", tipo, estilo(Color("#e2e8f0")))
		tema.set_stylebox("hover", tipo, estilo(Color("#bae6fd")))
		tema.set_stylebox("pressed", tipo, estilo(Color("#7dd3fc")))
		for color in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color"]:
			tema.set_color(color, tipo, Color("#0f172a"))
	ui.theme = tema
	capa.add_child(ui)

	var barra := PanelContainer.new()
	barra.set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	barra.offset_bottom = 42
	barra.add_theme_stylebox_override("panel", estilo(Color("#f8fafc")))
	var cabecera := HBoxContainer.new()
	cabecera.add_child(etiqueta("Pereira 3D", 20))
	var aviso_datos := etiqueta("Maqueta aproximada · datos abiertos", 13)
	aviso_datos.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	aviso_datos.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	cabecera.add_child(aviso_datos)
	cabecera.add_child(fps)
	var escala := OptionButton.new()
	for medida in [3000, 3400, 3800]:
		escala.add_item("Zona · %d m" % medida, medida)
	escala.select([3000, 3400, 3800].find(lado))
	escala.item_selected.connect(func(indice: int):
		guardar_propuesta()
		if estado.text.begins_with("No se pudo"):
			escala.select([3000, 3400, 3800].find(lado))
			return
		get_tree().set_meta("lado", escala.get_item_id(indice))
		get_tree().reload_current_scene.call_deferred())
	cabecera.add_child(escala)
	barra.add_child(cabecera)
	ui.add_child(barra)

	var zona := PanelContainer.new()
	zona.position = Vector2(16, 72)
	zona.add_theme_stylebox_override("panel", estilo(Color("#f8fafc")))
	var nombre := VBoxContainer.new()
	nombre.add_child(etiqueta("Ir a un lugar", 14))
	var destino := OptionButton.new()
	for lugar: Array in lugares:
		destino.add_item(str(lugar[0]))
	destino.item_selected.connect(func(indice: int):
		var lugar: Array = lugares[indice]
		foco = Vector2(lugar[1], lugar[2])
		actualizar_vista())
	nombre.add_child(destino)
	var vista := OptionButton.new()
	for opcion in ["Órbita", "Vista superior", "Caminar", "Conducir"]:
		vista.add_item(opcion)
	vista.item_selected.connect(func(indice: int):
		modo = indice
		velocidad = 0
		actualizar_vista())
	nombre.add_child(vista)
	var mostrar := boton("Tráfico", func(): trafico.visible = not trafico.visible)
	mostrar.toggle_mode = true
	mostrar.button_pressed = true
	nombre.add_child(mostrar)
	boton_editar = boton("Editar mi propuesta", alternar_edicion)
	nombre.add_child(boton_editar)
	nombre.add_child(panel_editor)
	panel_editor.hide()
	panel_editor.add_child(boton("Elegir edificio o calle", func(): elegir_herramienta("seleccionar")))
	panel_editor.add_child(boton("Plantar árbol", func(): elegir_herramienta("plantar")))
	panel_editor.add_child(boton("Demoler", func(): elegir_herramienta("demoler")))
	var historial := HBoxContainer.new()
	historial.add_child(boton("Deshacer", deshacer))
	historial.add_child(boton("Rehacer", rehacer))
	panel_editor.add_child(historial)
	var comparar := boton("Ver ciudad de referencia", func():
		if editando:
			alternar_edicion()
		referencia = not referencia
		aplicar_propuesta()
		estado.text = "Ciudad de referencia" if referencia else "Mi propuesta")
	comparar.toggle_mode = true
	nombre.add_child(comparar)
	nombre.add_child(boton("Guardar propuesta", guardar_propuesta))
	zona.add_child(nombre)
	ui.add_child(zona)

	inspector.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	inspector.offset_left = -278
	inspector.offset_right = -16
	inspector.offset_top = 148
	inspector.add_theme_stylebox_override("panel", estilo(Color("#f8fafc")))
	var propiedades := VBoxContainer.new()
	propiedades.add_child(detalle)
	dimension.min_value = 1
	dimension.max_value = 200
	dimension.step = 0.5
	dimension.suffix = "m"
	propiedades.add_child(dimension)
	propiedades.add_child(boton("Aplicar", cambiar_dimension))
	inspector.add_child(propiedades)
	ui.add_child(inspector)
	inspector.hide()

	var ajustes := PanelContainer.new()
	ajustes.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	ajustes.offset_left = -244
	ajustes.offset_right = -16
	ajustes.offset_top = 72
	ajustes.add_theme_stylebox_override("panel", estilo(Color("#f8fafc")))
	var opciones := VBoxContainer.new()
	opciones.add_theme_constant_override("separation", 8)
	ajustes.add_child(opciones)
	ui.add_child(ajustes)
	var campos := VBoxContainer.new()
	campos.add_theme_constant_override("separation", 8)
	campos.visible = false
	var abrir := boton("Ajustes", func():
		campos.visible = not campos.visible
		inspector.visible = editando and not campos.visible and not seleccionado.is_empty())
	abrir.toggle_mode = true
	opciones.add_child(abrir)
	opciones.add_child(campos)
	campos.add_child(etiqueta("Calidad de imagen", 14))
	for texto in ["Baja", "Media", "Alta"]:
		selector_calidad.add_item(texto)
	selector_calidad.select(calidad)
	selector_calidad.item_selected.connect(cambiar_calidad)
	campos.add_child(selector_calidad)
	campos.add_child(etiqueta("Distancia de detalle", 14))
	for texto in ["Corta · 300 m", "Media · 600 m", "Larga · 1000 m"]:
		selector_distancia.add_item(texto)
	selector_distancia.select(distancia)
	selector_distancia.item_selected.connect(cambiar_distancia)
	campos.add_child(selector_distancia)
	contador.add_theme_font_size_override("font_size", 13)
	campos.add_child(contador)
	campos.add_child(boton("Exportar JSON", func(): elegir_archivo(true)))
	campos.add_child(boton("Importar JSON", func(): elegir_archivo(false)))
	intercambio.access = FileDialog.ACCESS_FILESYSTEM
	intercambio.filters = PackedStringArray(["*.json ; Propuesta de Pereira"])
	intercambio.file_selected.connect(procesar_archivo)
	ui.add_child(intercambio)

	var aviso := PanelContainer.new()
	aviso.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_LEFT)
	aviso.offset_left = 16
	aviso.offset_top = -88
	aviso.offset_bottom = -56
	aviso.add_theme_stylebox_override("panel", estilo(Color("#f8fafc")))
	estado.text = "Disponible sin conexión"
	estado.add_theme_font_size_override("font_size", 14)
	aviso.add_child(estado)
	ui.add_child(aviso)

	var pie := PanelContainer.new()
	pie.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	pie.offset_top = -48
	pie.add_theme_stylebox_override("panel", estilo(Color("#f8fafc")))
	var fila := HBoxContainer.new()
	var ayuda := etiqueta("Arrastrar para girar · Botón derecho para desplazar · Rueda para acercar", 12)
	ayuda.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	ayuda.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	fila.add_child(ayuda)
	var credito := LinkButton.new()
	credito.text = "© OpenStreetMap · Relieve Mapzen"
	credito.add_theme_font_size_override("font_size", 12)
	credito.pressed.connect(func(): OS.shell_open("https://www.openstreetmap.org/copyright"))
	fila.add_child(credito)
	pie.add_child(fila)
	ui.add_child(pie)


func verificar(condicion: bool, mensaje: String) -> bool:
	if not condicion:
		push_error(mensaje)
		get_tree().quit(1)
	return condicion


func comprobar_prototipo() -> void:
	var antes := ConfigFile.new()
	var existia := antes.load(ARCHIVO_AJUSTES) == OK
	var calidad_inicial := calidad
	var distancia_inicial := distancia
	if not verificar(sectores_activos.size() > 0, "El mapa no generó sectores."):
		return
	selector_distancia.select(2)
	selector_distancia.item_selected.emit(2)
	var lejanos := sectores_activos.size()
	var recursos: Array[WeakRef] = []
	for sector: MeshInstance3D in sectores_activos.values():
		recursos.append(weakref(sector.mesh))
	var descargados := liberados
	selector_distancia.select(0)
	selector_distancia.item_selected.emit(0)
	if not verificar(sectores_activos.size() < lejanos and liberados > descargados, "No se descargaron los sectores lejanos."):
		return
	var mallas_liberadas := 0
	for recurso: WeakRef in recursos:
		if recurso.get_ref() == null:
			mallas_liberadas += 1
	if not verificar(mallas_liberadas > 0, "Las mallas de los sectores siguen en memoria."):
		return
	var cantidad := sectores_activos.size()
	desplazar(Vector2(280, 0))
	if not verificar(foco.length() > 0, "El desplazamiento no movió la cámara."):
		return
	volver_a_plaza()
	if not verificar(foco == Vector2.ZERO and sectores_activos.size() == cantidad, "No se restableció la vista de la plaza."):
		return
	selector_calidad.select(0)
	selector_calidad.item_selected.emit(0)
	calidad = 2
	distancia = 2
	cargar_ajustes()
	if not verificar(calidad == 0 and distancia == 0, "Los ajustes no se guardaron correctamente."):
		return
	aplicar_calidad()
	await get_tree().process_frame
	if DisplayServer.get_name() != "headless":
		await RenderingServer.frame_post_draw
		var imagen := get_viewport().get_texture().get_image()
		if not verificar(not imagen.is_empty(), "La aplicación no dibujó la escena."):
			return
		for argumento in OS.get_cmdline_user_args():
			if argumento.begins_with("--captura="):
				imagen.save_png(argumento.trim_prefix("--captura="))
	if not verificar(geometria.datos.buildings.size() > 100 and lugares.size() >= 4 and geometria.datos.maxX - geometria.datos.minX == lado, "No se cargó la ciudad ampliada."):
		return
	registrar("arbol_prueba", {"arbol": Vector2(10, 30)})
	if not verificar(bosque.get_child_count() == 2, "No se plantó el árbol."):
		return
	deshacer()
	if not verificar(bosque.get_child_count() == 0, "No se deshizo el cambio."):
		return
	rehacer()
	guardar_propuesta()
	cambios.clear()
	cargar_propuesta()
	DirAccess.remove_absolute(ruta_propuesta())
	if not verificar(cambios.has("arbol_prueba"), "La propuesta no se guardó correctamente."):
		return
	if existia:
		antes.save(ARCHIVO_AJUSTES)
	else:
		DirAccess.remove_absolute(ARCHIVO_AJUSTES)
	calidad = calidad_inicial
	distancia = distancia_inicial
	print("Mapa Godot verificado: zona local, cámara, ajustes y liberación de mallas.")
	get_tree().quit(42)


func elegir_herramienta(nueva: String) -> void:
	herramienta = nueva
	seleccionado.clear()
	inspector.hide()
	match nueva:
		"plantar": estado.text = "Haz clic en el suelo para plantar un árbol."
		"demoler": estado.text = "Haz clic en un edificio o calle para retirarlo."
		_: estado.text = "Haz clic en un edificio o calle para editarlo."


func alternar_edicion() -> void:
	if referencia:
		estado.text = "Cierra la comparación para editar tu propuesta."
		return
	editando = not editando
	panel_editor.visible = editando
	boton_editar.text = "Terminar de editar" if editando else "Editar mi propuesta"
	elegir_herramienta("seleccionar")
	if not editando:
		estado.text = "Mi propuesta"


func punto_del_mapa(pantalla: Vector2) -> Variant:
	var inicio := camara.project_ray_origin(pantalla)
	var rayo := camara.project_ray_normal(pantalla)
	if rayo.y >= -0.01:
		return null
	var anterior := 0.0
	for longitud in range(4, 4000, 4):
		var punto := inicio + rayo * longitud
		if punto.y <= geometria.altura(punto.x, punto.z):
			var final := float(longitud)
			for iteracion in range(6):
				var medio := (anterior + final) / 2.0
				punto = inicio + rayo * medio
				if punto.y > geometria.altura(punto.x, punto.z):
					anterior = medio
				else:
					final = medio
			var plano := Vector2(punto.x, punto.z)
			if Rect2(geometria.origen, geometria.limite - geometria.origen).has_point(plano):
				return plano
			return null
		anterior = float(longitud)
	return null


func editar_en(pantalla: Vector2) -> void:
	var punto: Variant = punto_del_mapa(pantalla)
	if punto == null:
		return
	var encontrado: Dictionary = geometria.buscar(punto)
	if herramienta == "plantar":
		if not encontrado.is_empty():
			estado.text = "Elige un espacio libre para plantar."
			return
		var clave := "arbol_%.2f_%.2f" % [punto.x, punto.y]
		registrar(clave, {"arbol": punto})
		return
	seleccionado = encontrado
	inspector.hide()
	if encontrado.is_empty():
		return
	var id := str(encontrado.id)
	if herramienta == "demoler":
		registrar(id, {"eliminado": true})
		seleccionado.clear()
		return
	detalle.text = "Altura del edificio" if encontrado.tipo == "Edificio" else "Anchura de la calle"
	dimension.min_value = 2 if encontrado.tipo == "Calle" else 1
	dimension.max_value = 40 if encontrado.tipo == "Calle" else 200
	dimension.value = cambios.get(id, {}).get("dimension", encontrado.dimension)
	inspector.show()


func cambiar_dimension() -> void:
	if seleccionado.is_empty() or not editando:
		return
	registrar(str(seleccionado.id), {"dimension": dimension.value})


func registrar(clave: String, cambio: Dictionary) -> void:
	if cambios.get(clave) == cambio:
		return
	pasado.append(cambios.duplicate(true))
	if pasado.size() > 50:
		pasado.pop_front()
	futuro.clear()
	cambios[clave] = cambio
	aplicar_propuesta()
	estado.text = "Propuesta modificada"


func deshacer() -> void:
	if pasado.is_empty():
		return
	futuro.append(cambios)
	cambios = pasado.pop_back()
	elegir_herramienta("seleccionar")
	aplicar_propuesta()
	estado.text = "Cambio deshecho"


func rehacer() -> void:
	if futuro.is_empty():
		return
	pasado.append(cambios)
	cambios = futuro.pop_back()
	elegir_herramienta("seleccionar")
	aplicar_propuesta()
	estado.text = "Cambio rehecho"


func aplicar_propuesta() -> void:
	geometria.modificaciones = {} if referencia else cambios
	for celda: Vector2i in sectores_activos:
		var sector: MeshInstance3D = sectores_activos[celda]
		remove_child(sector)
		sector.free()
	sectores_activos.clear()
	actualizar_sectores()
	for arbol in bosque.get_children():
		arbol.free()
	if referencia:
		return
	var copa := SphereMesh.new()
	copa.radius = 1.6
	copa.height = 3.2
	var hojas := StandardMaterial3D.new()
	hojas.albedo_color = Color("#3f7545")
	copa.material = hojas
	var tronco := CylinderMesh.new()
	tronco.top_radius = 0.12
	tronco.bottom_radius = 0.2
	tronco.height = 2.8
	var madera := StandardMaterial3D.new()
	madera.albedo_color = Color("#674730")
	tronco.material = madera
	for cambio: Dictionary in cambios.values():
		if not cambio.has("arbol"):
			continue
		var punto: Vector2 = cambio.arbol
		var base: Vector3 = geometria.punto_suelo(punto)
		var pie := MeshInstance3D.new()
		pie.mesh = tronco
		pie.position = base + Vector3.UP * 1.4
		bosque.add_child(pie)
		var parte_alta := MeshInstance3D.new()
		parte_alta.mesh = copa
		parte_alta.position = base + Vector3.UP * 3.0
		bosque.add_child(parte_alta)


func ruta_propuesta() -> String:
	return "user://propuesta-prueba.cfg" if comprobar else "user://plaza-%d.cfg" % lado


func cargar_propuesta() -> void:
	var archivo := ConfigFile.new()
	if archivo.load(ruta_propuesta()) != OK:
		return
	var guardado: Variant = archivo.get_value("propuesta", "cambios", {})
	if guardado is Dictionary:
		cambios = guardado


func guardar_propuesta() -> void:
	var archivo := ConfigFile.new()
	archivo.set_value("propuesta", "cambios", cambios)
	var resultado := archivo.save(ruta_propuesta())
	estado.text = "Propuesta guardada en este equipo" if resultado == OK else "No se pudo guardar la propuesta"


func preparar_trafico(calles: Array) -> void:
	var forma := BoxMesh.new()
	forma.size = Vector3(1.7, 1.4, 3.6)
	var pintura := StandardMaterial3D.new()
	pintura.albedo_color = Color("#df812c")
	forma.material = pintura
	for calle: Array in calles:
		if calle[1] == 1 or calle[2].size() < 12:
			continue
		var camino := Curve3D.new()
		var puntos: Array = calle[2]
		camino.add_point(geometria.punto_suelo(Vector2(puntos[0], puntos[1]), 1.1))
		for i in range(2, puntos.size(), 4):
			camino.add_point(geometria.punto_suelo(Vector2(puntos[i], puntos[i+1]), 1.1))
		if camino.get_baked_length() < 60:
			continue
		var auto := MeshInstance3D.new()
		auto.mesh = forma
		trafico.add_child(auto)
		rutas.append([camino, auto, calle[3], 0.0])
		if rutas.size() >= 24:
			break


func _process(delta: float) -> void:
	fps.text = "%d FPS" % Engine.get_frames_per_second()
	if modo >= 2 and not dimension.has_focus():
		var avance := float(Input.is_physical_key_pressed(KEY_W)) - float(Input.is_physical_key_pressed(KEY_S))
		var giro_tecla := float(Input.is_physical_key_pressed(KEY_A)) - float(Input.is_physical_key_pressed(KEY_D))
		giro += giro_tecla * delta * 1.5
		velocidad = move_toward(velocidad, avance * (4.0 if modo == 2 else 16.0), delta * 10.0)
		if velocidad != 0 or giro_tecla != 0:
			foco -= Vector2(sin(giro), cos(giro)) * velocidad * delta
			actualizar_vista()
	if trafico.visible:
		for ruta: Array in rutas:
			var camino: Curve3D = ruta[0]
			var auto: MeshInstance3D = ruta[1]
			var largo := camino.get_baked_length()
			ruta[3] = fmod(float(ruta[3]) + delta * 7.0, 2 * largo)
			var recorrido := pingpong(float(ruta[3]), largo)
			auto.position = camino.sample_baked(recorrido)
			auto.visible = not geometria.modificaciones.get(ruta[2], {}).get("eliminado", false)
			var siguiente := camino.sample_baked(minf(recorrido + 0.5, largo))
			if auto.position.distance_to(siguiente) > 0.01:
				auto.look_at(siguiente)


func elegir_archivo(exportar: bool) -> void:
	intercambio.file_mode = FileDialog.FILE_MODE_SAVE_FILE if exportar else FileDialog.FILE_MODE_OPEN_FILE
	intercambio.title = "Exportar propuesta" if exportar else "Abrir propuesta de la misma zona"
	intercambio.current_file = "pereira-%d.json" % lado if exportar else ""
	intercambio.popup_centered_ratio(0.7)


func procesar_archivo(ruta: String) -> void:
	var base: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://zona-base-%d.json" % lado))
	if intercambio.file_mode == FileDialog.FILE_MODE_SAVE_FILE:
		for grupo in ["buildings", "roads"]:
			var campo := "height" if grupo == "buildings" else "width"
			var salida := []
			for elemento: Dictionary in base[grupo]:
				var cambio: Dictionary = cambios.get(elemento.id, {})
				if cambio.get("eliminado", false):
					continue
				elemento[campo] = cambio.get("dimension", elemento[campo])
				salida.append(elemento)
			base[grupo] = salida
		var cruces := []
		for cruce: Dictionary in base.junctions:
			var miembros := []
			for miembro: Dictionary in cruce.members:
				if not cambios.get(miembro.roadId, {}).get("eliminado", false):
					miembros.append(miembro)
			if miembros.size() >= 2:
				cruce.members = miembros
				cruces.append(cruce)
		base.junctions = cruces
		for clave in cambios:
			if cambios[clave].has("arbol"):
				var punto: Vector2 = cambios[clave].arbol
				base.props.append({"id": clave, "elementId": "arbol-guayacan-amarillo", "position": {"x": punto.x, "z": punto.y}, "rotationDeg": 0})
		var archivo := FileAccess.open(ruta, FileAccess.WRITE)
		if archivo == null:
			estado.text = "Error al abrir el archivo"
			return
		archivo.store_string(JSON.stringify(base))
		archivo.close()
		estado.text = "Propuesta exportada"
		return
	var propuesta: Variant = JSON.parse_string(FileAccess.get_file_as_string(ruta))
	estado.text = "Archivo incompatible con esta zona"
	if not propuesta is Dictionary or propuesta.get("schemaVersion") != 3 or not propuesta.get("metadata") is Dictionary:
		return
	if propuesta.metadata.get("datasetId") != base.metadata.datasetId:
		return
	var nuevos := {}
	for grupo in ["buildings", "roads"]:
		if not propuesta.get(grupo) is Array:
			return
		var campo := "height" if grupo == "buildings" else "width"
		var por_id := {}
		for elemento in propuesta[grupo]:
			if not elemento is Dictionary or not elemento.get("id") is String or not elemento.get(campo) is float:
				return
			por_id[elemento.id] = elemento[campo]
		for elemento: Dictionary in base[grupo]:
			if not por_id.has(elemento.id):
				nuevos[elemento.id] = {"eliminado": true}
			elif por_id[elemento.id] != elemento[campo]:
				var valor := float(por_id[elemento.id])
				if valor < 1 or valor > 200 or (grupo == "roads" and (valor < 2 or valor > 40)):
					return
				nuevos[elemento.id] = {"dimension": valor}
	if not propuesta.get("props", []) is Array:
		return
	for objeto in propuesta.get("props", []):
		if not objeto is Dictionary or not objeto.get("position") is Dictionary:
			return
		if not objeto.position.get("x") is float or not objeto.position.get("z") is float:
			return
		var punto := Vector2(objeto.position.x, objeto.position.z)
		if absf(punto.x) > lado / 2.0 or absf(punto.y) > lado / 2.0:
			return
		nuevos["arbol_%.2f_%.2f" % [punto.x, punto.y]] = {"arbol": punto}
	pasado.append(cambios)
	futuro.clear()
	cambios = nuevos
	elegir_herramienta("seleccionar")
	aplicar_propuesta()
	estado.text = "Se importaron alturas, anchos, demoliciones y árboles"
