#!/usr/bin/env bash
# Aviso del orquestador por Telegram (Hermes) y registro para el visor.
# Uso: bash .team/scripts/avisar.sh "<proyecto>" "texto"
# HERMES: ruta del ejecutable si no está en PATH.
set -euo pipefail
msg="$1: $2"
"${HERMES:-hermes}" send --to telegram "$msg"
printf '%s | %s\n' "$(date +'%d/%m %H:%M')" "${msg//$'\n'/ · }" >>"$(dirname "$0")/../telegram-salida.log"
