"""Visor del chat de Telegram del perfil Hermes `equipo` (solo lectura).

Muestra los mensajes del usuario y las respuestas de Hermes (state.db del perfil,
abierto en modo ro) y los avisos que manda el orquestador con `hermes send`
(registrados en .team/telegram-salida.log). Refresca cada 2 s.
Uso: py .team/scripts/telegram-chat.py   (HERMES_EQUIPO_DB cambia la ruta del state.db)
"""
import os
import sqlite3
import sys
import time
from datetime import datetime

DB = os.environ.get("HERMES_EQUIPO_DB", os.path.expanduser("~/AppData/Local/hermes/profiles/equipo/state.db"))
OUT_LOG = os.path.join(os.path.dirname(__file__), "..", "telegram-salida.log")
SQL = """select m.id, m.timestamp, m.role, m.content from messages m
join sessions s on s.id = m.session_id
where s.source = 'telegram' and m.role in ('user', 'assistant')
  and m.content is not null and trim(m.content) <> '' and m.id > ?
order by m.id"""


def stamp(ts):
    try:
        return datetime.fromtimestamp(float(ts)).strftime("%d/%m %H:%M")
    except (TypeError, ValueError):
        return str(ts)[:16]


def show(when, who, text):
    print(f"\n[{when}] {who}\n{text.strip()}", flush=True)


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    print("Chat de Telegram · perfil equipo (solo lectura). Ctrl+C para salir.", flush=True)
    last_id, out_pos = 0, 0
    while True:
        if os.path.exists(DB):
            try:
                con = sqlite3.connect(f"file:{DB}?mode=ro", uri=True, timeout=2)
                for mid, ts, role, content in con.execute(SQL, (last_id,)):
                    show(stamp(ts), "Tú" if role == "user" else "Hermes", content)
                    last_id = mid
                con.close()
            except sqlite3.Error as err:
                print(f"(state.db no disponible: {err})", flush=True)
        if os.path.exists(OUT_LOG):
            with open(OUT_LOG, encoding="utf-8") as fh:
                fh.seek(out_pos)
                for line in fh:
                    when, _, text = line.rstrip("\n").partition(" | ")
                    show(when, "Coordinador (aviso)", text)
                out_pos = fh.tell()
        time.sleep(2)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
