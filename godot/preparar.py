"""Prepara los recursos compartidos del prototipo para su exportación en Godot."""
from pathlib import Path
from shutil import copyfile

project = Path(__file__).resolve().parent
root = project.parent
copyfile(root / "web/zona.json", project / "zona.json")
copyfile(root / "web/public/icon-512.png", project / "icono.png")
print("Zona e icono preparados para Godot.")
