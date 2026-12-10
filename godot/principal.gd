extends Node3D

const Geometria = preload("res://geometria.gd")
const DISTANCIAS := [150.0, 240.0, 380.0]
const RESOLUCIONES := [0.7, 1.0, 1.35]
const ARCHIVO_AJUSTES := "user://ajustes.cfg"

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


func _ready() -> void:
	comprobar = "--comprobar" in OS.get_cmdline_user_args()
	var contenido := FileAccess.get_file_as_string("res://zona.json")
	var datos = JSON.parse_string(contenido)
	if not datos is Dictionary:
		push_error("No se pudo leer la zona de Pereira.")
		get_tree().quit(1)
		return
	geometria = Geometria.new(datos)
	Engine.max_fps = 60
	add_child(geometria.crear_terreno())
	add_child(camara)
	camara.fov = 45
	camara.far = 1400
	iluminar()
	cargar_ajustes()
	crear_interfaz()
	aplicar_calidad()
	actualizar_vista()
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
		var cerca: bool = geometria.distancia(celda, foco) <= DISTANCIAS[distancia]
		if cerca and not sectores_activos.has(celda):
			var sector: MeshInstance3D = geometria.crear_sector(celda)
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
	foco.x = clampf(foco.x, -348, 348)
	foco.y = clampf(foco.y, -348, 348)
	var objetivo := Vector3(foco.x, geometria.altura(foco.x, foco.y), foco.y)
	camara.position = objetivo + Vector3(sin(giro) * cos(inclinacion), sin(inclinacion), cos(giro) * cos(inclinacion)) * zoom
	camara.look_at(objetivo)
	actualizar_sectores()


func volver_a_plaza() -> void:
	foco = Vector2.ZERO
	giro = 0.696
	inclinacion = 0.75
	zoom = 282
	actualizar_vista()


func _unhandled_input(evento: InputEvent) -> void:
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
	tema.set_color("font_color", "Label", Color("#f4f4ea"))
	for tipo in ["Button", "OptionButton"]:
		tema.set_stylebox("normal", tipo, estilo(Color("#26423a")))
		tema.set_stylebox("hover", tipo, estilo(Color("#345448")))
		tema.set_stylebox("pressed", tipo, estilo(Color("#43644e")))
	ui.theme = tema
	capa.add_child(ui)

	var barra := PanelContainer.new()
	barra.set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	barra.offset_bottom = 54
	barra.add_theme_stylebox_override("panel", estilo(Color("#172b28")))
	barra.add_child(etiqueta("Pereira 2050", 20))
	ui.add_child(barra)

	var zona := PanelContainer.new()
	zona.position = Vector2(16, 72)
	zona.add_theme_stylebox_override("panel", estilo(Color("#172b28")))
	var nombre := VBoxContainer.new()
	nombre.add_child(etiqueta("Centro de Pereira", 13))
	nombre.add_child(etiqueta("Plaza de Bolívar", 25))
	nombre.add_child(boton("Volver a la plaza", volver_a_plaza))
	zona.add_child(nombre)
	ui.add_child(zona)

	var ajustes := PanelContainer.new()
	ajustes.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	ajustes.offset_left = -244
	ajustes.offset_right = -16
	ajustes.offset_top = 72
	ajustes.add_theme_stylebox_override("panel", estilo(Color("#172b28")))
	var opciones := VBoxContainer.new()
	opciones.add_theme_constant_override("separation", 8)
	ajustes.add_child(opciones)
	ui.add_child(ajustes)
	var campos := VBoxContainer.new()
	campos.add_theme_constant_override("separation", 8)
	campos.visible = false
	var abrir := boton("Ajustes", func(): campos.visible = not campos.visible)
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
	for texto in ["Corta · 150 m", "Media · 240 m", "Larga · 380 m"]:
		selector_distancia.add_item(texto)
	selector_distancia.select(distancia)
	selector_distancia.item_selected.connect(cambiar_distancia)
	campos.add_child(selector_distancia)
	contador.add_theme_font_size_override("font_size", 13)
	campos.add_child(contador)

	var aviso := PanelContainer.new()
	aviso.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_LEFT)
	aviso.offset_left = 16
	aviso.offset_top = -88
	aviso.offset_bottom = -56
	aviso.add_theme_stylebox_override("panel", estilo(Color("#172b28")))
	estado.text = "Disponible sin conexión"
	estado.add_theme_font_size_override("font_size", 14)
	aviso.add_child(estado)
	ui.add_child(aviso)

	var pie := PanelContainer.new()
	pie.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	pie.offset_top = -48
	pie.add_theme_stylebox_override("panel", estilo(Color("#172b28")))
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
	if existia:
		antes.save(ARCHIVO_AJUSTES)
	else:
		DirAccess.remove_absolute(ARCHIVO_AJUSTES)
	calidad = calidad_inicial
	distancia = distancia_inicial
	print("Mapa Godot verificado: zona local, cámara, ajustes y liberación de mallas.")
	get_tree().quit(42)
