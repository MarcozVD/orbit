<#
Desinstala el gancho de Orbit del perfil de Hermes y borra su configuración privada.

Uso:

  pwsh -File crates/notify/hermes-hook/uninstall.ps1                 # perfil por defecto
  pwsh -File crates/notify/hermes-hook/uninstall.ps1 -Profile equipo # perfil equipo
  pwsh -File crates/notify/hermes-hook/uninstall.ps1 -KeepConfig     # conserva el token

Borra `<home de Hermes>/hooks/orbit-telegram` (o
`profiles/<perfil>/hooks/orbit-telegram`) y, salvo `-KeepConfig`,
`%LOCALAPPDATA%\orbit\hermes-hook.json`. Reinicia el gateway para que deje de cargarlo.
#>
param(
    [string]$Profile = "",
    [switch]$KeepConfig
)

$ErrorActionPreference = "Stop"

if ($Profile -ne "" -and $Profile -notmatch '^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$') {
    throw "Nombre de perfil de Hermes inválido."
}

$hermesHome = Join-Path $env:LOCALAPPDATA "hermes"
if ($Profile -ne "") {
    $hermesHome = Join-Path $hermesHome (Join-Path "profiles" $Profile)
}
$hookDir = Join-Path $hermesHome (Join-Path "hooks" "orbit-telegram")
if (Test-Path $hookDir) {
    Remove-Item -Recurse -Force $hookDir
    Write-Host "Gancho desinstalado de $hookDir"
} else {
    Write-Host "No había gancho instalado en $hookDir"
}

$configPath = Join-Path (Join-Path $env:LOCALAPPDATA "orbit") "hermes-hook.json"
if (-not $KeepConfig -and (Test-Path $configPath)) {
    Remove-Item -Force $configPath
    Write-Host "Configuración privada borrada: $configPath"
}

Write-Host "Reinicia el gateway de Hermes para que deje de cargar el gancho."
