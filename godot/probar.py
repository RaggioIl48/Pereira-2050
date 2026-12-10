"""Comprueba la aplicación nativa mediante su recorrido de prueba integrado."""
import subprocess
import sys

if len(sys.argv) < 2:
    raise SystemExit("Indica la ruta al ejecutable de Godot o de Pereira 2050.")
try:
    result = subprocess.run([*sys.argv[1:], "--", "--comprobar"], timeout=90)
except (OSError, subprocess.TimeoutExpired) as error:
    raise SystemExit(f"No se pudo completar la prueba: {error}") from error
if result.returncode != 42:
    raise SystemExit(f"La comprobación terminó con el código {result.returncode}.")
print("Prueba nativa de Pereira 2050 completada.")
