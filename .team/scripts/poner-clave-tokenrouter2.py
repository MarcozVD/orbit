"""Pone la clave de TokenRouter 2 en la config de OpenCode sin mostrarla.
Uso: copia la clave (Ctrl+C) y ejecuta: py .team/scripts/poner-clave-tokenrouter2.py
Lee el portapapeles; no imprime la clave."""
import json, os, subprocess
p = os.path.expanduser("~/.config/opencode/opencode.json")
key = subprocess.run(["powershell", "-NoProfile", "-Command", "Get-Clipboard -Raw"],
                     capture_output=True, text=True).stdout.strip()
assert key and " " not in key and len(key) > 15, "El portapapeles no parece una clave: copia la clave y vuelve a intentar."
d = json.load(open(p, encoding="utf-8"))
d["provider"]["tokenrouter2"]["options"]["apiKey"] = key
json.dump(d, open(p, "w", encoding="utf-8"), indent=2, ensure_ascii=False)
print(f"Listo: tokenrouter2 configurado (clave de {len(key)} caracteres, termina en ...{key[-4:]}).")
