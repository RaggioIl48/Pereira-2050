extends RefCounted

const TAMANO_SECTOR := 120.0
const SUELO := Color("#b8c399")
const CALLE := Color("#61706b")
const SENDERO := Color("#a79e88")
const HITO := Color("#d0a36a")
const PARED := Color("#ccbb9d")
const CUBIERTA := Color("#ab9277")

var datos: Dictionary
var sectores: Dictionary = {}
var origen: Vector2
var limite: Vector2
var columnas: int
var modificaciones: Dictionary = {}
var paso: float
var filas: int
var material := StandardMaterial3D.new()


func _init(zona: Dictionary) -> void:
	datos = zona
	origen = Vector2(datos.minX, datos.minZ)
	limite = Vector2(datos.maxX, datos.maxZ)
	paso = float(datos.step)
	columnas = int(datos.cols)
	filas = int(datos.rows)
	material.vertex_color_use_as_albedo = true
	material.cull_mode = BaseMaterial3D.CULL_DISABLED
	material.roughness = 1.0
	agrupar_sectores()


func altura(x: float, z: float) -> float:
	var u := clampf((x - origen.x) / paso, 0, columnas - 1)
	var v := clampf((z - origen.y) / paso, 0, filas - 1)
	var columna := mini(int(floor(u)), columnas - 2)
	var fila := mini(int(floor(v)), filas - 2)
	var indice := fila * columnas + columna
	var dx := u - columna
	var dz := v - fila
	var a := float(datos.heights[indice]) / 10.0
	var b := float(datos.heights[indice + 1]) / 10.0
	var c := float(datos.heights[indice + columnas]) / 10.0
	var d := float(datos.heights[indice + columnas + 1]) / 10.0
	if dx + dz <= 1:
		return a + dx * (b - a) + dz * (c - a)
	return d + (1 - dx) * (c - d) + (1 - dz) * (b - d)


func celda_en(punto: Vector2) -> Vector2i:
	return Vector2i(((punto - origen) / TAMANO_SECTOR).floor())


func sector_en(x: float, z: float) -> Vector2i:
	var celda := celda_en(Vector2(x, z))
	if not sectores.has(celda):
		sectores[celda] = {"edificios": [], "calles": []}
	return celda


func centro(poligono: Array) -> Vector2:
	var punto := Vector2.ZERO
	for i in range(0, poligono.size(), 2):
		punto += Vector2(float(poligono[i]), float(poligono[i + 1]))
	return punto / (poligono.size() / 2.0)


func agrupar_sectores() -> void:
	for edificio: Array in datos.buildings:
		var punto := centro(edificio[2])
		sectores[sector_en(punto.x, punto.y)].edificios.append(edificio)
	for via: Array in datos.roads:
		var puntos: Array = via[2]
		for i in range(0, puntos.size(), 4):
			var inicio := Vector2(float(puntos[i]), float(puntos[i + 1]))
			var final := Vector2(float(puntos[i + 2]), float(puntos[i + 3]))
			var tramos := int(ceil(inicio.distance_to(final) / 8.0))
			for n in tramos:
				var a := inicio.lerp(final, n / float(tramos))
				var b := inicio.lerp(final, (n + 1) / float(tramos))
				var medio := (a + b) / 2
				sectores[sector_en(medio.x, medio.y)].calles.append([a, b, float(via[0]), int(via[1]), str(via[3])])


func distancia(celda: Vector2i, punto: Vector2) -> float:
	var esquina := origen + Vector2(celda) * TAMANO_SECTOR
	var dx := maxf(maxf(esquina.x - punto.x, 0), punto.x - esquina.x - TAMANO_SECTOR)
	var dz := maxf(maxf(esquina.y - punto.y, 0), punto.y - esquina.y - TAMANO_SECTOR)
	return Vector2(dx, dz).length()


func triangulo(superficie: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, color: Color) -> void:
	superficie.set_color(color)
	superficie.add_vertex(a)
	superficie.add_vertex(b)
	superficie.add_vertex(c)


func cuadrilatero(superficie: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, d: Vector3, color: Color) -> void:
	triangulo(superficie, a, b, c, color)
	triangulo(superficie, a, c, d, color)


func punto_suelo(punto: Vector2, margen: float = 0.0) -> Vector3:
	return Vector3(punto.x, altura(punto.x, punto.y) + margen, punto.y)


func poligono(superficie: SurfaceTool, puntos: Array, techo: float, color: Color) -> void:
	var borde := PackedVector2Array()
	for i in range(0, puntos.size(), 2):
		borde.append(Vector2(float(puntos[i]), float(puntos[i + 1])))
	var indices := Geometry2D.triangulate_polygon(borde)
	for i in range(0, indices.size(), 3):
		var a := borde[indices[i]]
		var b := borde[indices[i + 1]]
		var c := borde[indices[i + 2]]
		triangulo(superficie, Vector3(a.x, techo, a.y), Vector3(b.x, techo, b.y), Vector3(c.x, techo, c.y), color)


func malla(superficie: SurfaceTool) -> MeshInstance3D:
	superficie.generate_normals()
	var instancia := MeshInstance3D.new()
	instancia.mesh = superficie.commit()
	instancia.material_override = material
	instancia.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return instancia


func crear_sector(celda: Vector2i, lejano: bool = false) -> MeshInstance3D:
	var superficie := SurfaceTool.new()
	superficie.begin(Mesh.PRIMITIVE_TRIANGLES)
	superficie.set_smooth_group(-1)
	var sector: Dictionary = sectores[celda]
	for via: Array in sector.calles:
		var cambio: Dictionary = modificaciones.get(via[4], {})
		if cambio.get("eliminado", false):
			continue
		var a: Vector2 = via[0]
		var b: Vector2 = via[1]
		var sentido := (b - a).normalized()
		var lado := Vector2(-sentido.y, sentido.x) * float(cambio.get("dimension", via[2])) / 2
		var color := SENDERO if int(via[3]) == 1 else CALLE
		cuadrilatero(superficie, punto_suelo(a - lado, 0.34), punto_suelo(a + lado, 0.34),
			punto_suelo(b + lado, 0.34), punto_suelo(b - lado, 0.34), color)
	for edificio: Array in sector.edificios:
		var cambio: Dictionary = modificaciones.get(edificio[3], {})
		if cambio.get("eliminado", false):
			continue
		var puntos: Array = edificio[2]
		if lejano:
			var caja := Rect2(Vector2(puntos[0], puntos[1]), Vector2.ZERO)
			for k in range(2, puntos.size(), 2):
				caja = caja.expand(Vector2(puntos[k], puntos[k+1]))
			puntos = [caja.position.x, caja.position.y, caja.end.x, caja.position.y,
				caja.end.x, caja.end.y, caja.position.x, caja.end.y]
		var niveles := PackedFloat32Array()
		for i in range(0, puntos.size(), 2):
			niveles.append(altura(float(puntos[i]), float(puntos[i + 1])))
		var techo := niveles[niveles.size() - 1]
		for nivel in niveles:
			techo = maxf(techo, nivel)
		techo += float(cambio.get("dimension", edificio[0]))
		var hito := int(edificio[1]) == 1
		poligono(superficie, puntos, techo, HITO if hito else CUBIERTA)
		for i in range(0, puntos.size(), 2):
			var j := (i + 2) % puntos.size()
			var a := Vector3(float(puntos[i]), niveles[i / 2] - 0.2, float(puntos[i + 1]))
			var b := Vector3(float(puntos[j]), niveles[j / 2] - 0.2, float(puntos[j + 1]))
			cuadrilatero(superficie, a, b, Vector3(b.x, techo, b.z), Vector3(a.x, techo, a.z), HITO if hito else PARED)
	return malla(superficie)


func crear_terreno() -> MeshInstance3D:
	var superficie := SurfaceTool.new()
	superficie.begin(Mesh.PRIMITIVE_TRIANGLES)
	const SALTO := 3
	for fila in range(0, filas - 1, SALTO):
		for columna in range(0, columnas - 1, SALTO):
			var x := origen.x + columna * paso
			var z := origen.y + fila * paso
			var siguiente_x := minf(limite.x, x + SALTO * paso)
			var siguiente_z := minf(limite.y, z + SALTO * paso)
			var a := Vector3(x, altura(x, z), z)
			var b := Vector3(siguiente_x, altura(siguiente_x, z), z)
			var c := Vector3(x, altura(x, siguiente_z), siguiente_z)
			var d := Vector3(siguiente_x, altura(siguiente_x, siguiente_z), siguiente_z)
			triangulo(superficie, a, b, c, SUELO)
			triangulo(superficie, c, b, d, SUELO)
	return malla(superficie)


func buscar(punto: Vector2) -> Dictionary:
	var celda := celda_en(punto)
	var via_cercana: Dictionary = {}
	var distancia_minima := INF
	for dz in range(-1, 2):
		for dx in range(-1, 2):
			var sector: Dictionary = sectores.get(celda + Vector2i(dx, dz), {})
			for edificio: Array in sector.get("edificios", []):
				if modificaciones.get(edificio[3], {}).get("eliminado", false):
					continue
				var borde := PackedVector2Array()
				var coordenadas: Array = edificio[2]
				for i in range(0, coordenadas.size(), 2):
					borde.append(Vector2(coordenadas[i], coordenadas[i + 1]))
				if Geometry2D.is_point_in_polygon(punto, borde):
					return {"id": edificio[3], "tipo": "Edificio", "dimension": edificio[0]}
			for via: Array in sector.get("calles", []):
				if modificaciones.get(via[4], {}).get("eliminado", false):
					continue
				var distancia_via := punto.distance_to(Geometry2D.get_closest_point_to_segment(punto, via[0], via[1]))
				var ancho := float(modificaciones.get(via[4], {}).get("dimension", via[2]))
				if distancia_via <= ancho / 2.0 + 1.5 and distancia_via < distancia_minima:
					distancia_minima = distancia_via
					via_cercana = {"id": via[4], "tipo": "Calle", "dimension": via[2]}
	return via_cercana
