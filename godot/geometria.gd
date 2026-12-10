extends RefCounted

const TAMANO_SECTOR := 120.0
const SUELO := Color("#b8c399")
const CALLE := Color("#61706b")
const SENDERO := Color("#a79e88")
const PLAZA := Color("#d5bd90")
const PARQUE := Color("#809e65")
const HITO := Color("#d0a36a")
const PARED := Color("#ccbb9d")
const CUBIERTA := Color("#ab9277")

var datos: Dictionary
var sectores: Dictionary = {}
var radio: float
var paso: float
var filas: int
var material := StandardMaterial3D.new()


func _init(zona: Dictionary) -> void:
	datos = zona
	radio = float(datos.radius)
	paso = float(datos.step)
	filas = int(1 + 2 * radio / paso)
	material.vertex_color_use_as_albedo = true
	material.cull_mode = BaseMaterial3D.CULL_DISABLED
	material.roughness = 1.0
	agrupar_sectores()


func altura(x: float, z: float) -> float:
	var u := clampf((x + radio) / paso, 0, filas - 1)
	var v := clampf((z + radio) / paso, 0, filas - 1)
	var columna := mini(int(floor(u)), filas - 2)
	var fila := mini(int(floor(v)), filas - 2)
	var indice := fila * filas + columna
	var dx := u - columna
	var dz := v - fila
	var a := float(datos.heights[indice])
	var b := float(datos.heights[indice + 1])
	var c := float(datos.heights[indice + filas])
	var d := float(datos.heights[indice + filas + 1])
	if dx + dz <= 1:
		return a + dx * (b - a) + dz * (c - a)
	return d + (1 - dx) * (c - d) + (1 - dz) * (b - d)


func sector_en(x: float, z: float) -> Vector2i:
	var celda := Vector2i(int(floor((x + radio) / TAMANO_SECTOR)), int(floor((z + radio) / TAMANO_SECTOR)))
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
				sectores[sector_en(medio.x, medio.y)].calles.append([a, b, float(via[0]), int(via[1])])


func distancia(celda: Vector2i, punto: Vector2) -> float:
	var esquina := Vector2(celda) * TAMANO_SECTOR - Vector2.ONE * radio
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


func crear_sector(celda: Vector2i) -> MeshInstance3D:
	var superficie := SurfaceTool.new()
	superficie.begin(Mesh.PRIMITIVE_TRIANGLES)
	superficie.set_smooth_group(-1)
	var sector: Dictionary = sectores[celda]
	for via: Array in sector.calles:
		var a: Vector2 = via[0]
		var b: Vector2 = via[1]
		var sentido := (b - a).normalized()
		var lado := Vector2(-sentido.y, sentido.x) * float(via[2]) / 2
		var color := SENDERO if int(via[3]) == 1 else CALLE
		cuadrilatero(superficie, punto_suelo(a - lado, 0.34), punto_suelo(a + lado, 0.34),
			punto_suelo(b + lado, 0.34), punto_suelo(b - lado, 0.34), color)
	for edificio: Array in sector.edificios:
		var puntos: Array = edificio[2]
		var niveles := PackedFloat32Array()
		for i in range(0, puntos.size(), 2):
			niveles.append(altura(float(puntos[i]), float(puntos[i + 1])))
		var techo := niveles[niveles.size() - 1]
		for nivel in niveles:
			techo = maxf(techo, nivel)
		techo += float(edificio[0])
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
	var espacios: Array = []
	for espacio: Array in datos.spaces:
		var borde := PackedVector2Array()
		for i in range(0, espacio[1].size(), 2):
			borde.append(Vector2(float(espacio[1][i]), float(espacio[1][i + 1])))
		espacios.append([borde, PLAZA if int(espacio[0]) == 1 else PARQUE])
	for fila in filas - 1:
		for columna in filas - 1:
			var x := columna * paso - radio
			var z := fila * paso - radio
			var color := SUELO
			for espacio: Array in espacios:
				if Geometry2D.is_point_in_polygon(Vector2(x + paso / 2, z + paso / 2), espacio[0]):
					color = espacio[1]
			var a := punto_suelo(Vector2(x, z))
			var b := punto_suelo(Vector2(x + paso, z))
			var c := punto_suelo(Vector2(x, z + paso))
			var d := punto_suelo(Vector2(x + paso, z + paso))
			triangulo(superficie, a, b, c, color)
			triangulo(superficie, c, b, d, color)
	return malla(superficie)
