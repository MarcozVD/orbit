<#
Instala el gancho de Orbit en el perfil de Hermes que atiende el chat de la persona.

Uso (Windows, PowerShell):

  pwsh -File crates/notify/hermes-hook/install.ps1 -Chat <tu chat id> -Profile equipo

- `-Profile` vacío = perfil por defecto de Hermes (`%LOCALAPPDATA%\hermes\hooks`).
- `-Profile equipo` = perfil `equipo` (`%LOCALAPPDATA%\hermes\profiles\equipo\hooks`).
- `-Chat` se puede repetir; si se omite, se lee de `ORBIT_TELEGRAM_CHATS` (separados por comas).
  No hay valor por defecto: el chat se elige siempre explícitamente.
- El token **nunca** se pasa por línea de comandos (L4.12): se lee de `-TokenFile`
  (por defecto `%LOCALAPPDATA%\app.orbit.desktop\api.token`, el de la app Tauri) o de la
  variable de entorno `ORBIT_API_TOKEN`. No se imprime, no va al repositorio y no se escribe
  en `.team/`.
- Reinicia el gateway de Hermes después (`hermes gateway restart` o Ctrl+C y
  `hermes gateway run`): los ganchos se cargan al arrancar.
#>
param(
    [string]$Api = "http://127.0.0.1:8765",
    [string]$TokenFile = "",
    [string[]]$Chat = @(),
    [string]$Profile = "",
    [string]$HermesTarget = "telegram"
)

$ErrorActionPreference = "Stop"

if ($Chat.Count -eq 0 -and $env:ORBIT_TELEGRAM_CHATS) {
    $Chat = $env:ORBIT_TELEGRAM_CHATS -split ',' |
        ForEach-Object { $_.Trim() } |
        Where-Object { $_ -ne "" }
}
if ($Chat.Count -eq 0) {
    throw "Indica el chat con -Chat <id> o exporta ORBIT_TELEGRAM_CHATS (separados por comas)."
}
foreach ($id in $Chat) {
    if ($id -notmatch '^-?\d{5,20}$') {
        throw "Chat de Telegram inválido: $id"
    }
}

if ($TokenFile -eq "") {
    $TokenFile = Join-Path $env:LOCALAPPDATA "app.orbit.desktop\api.token"
}
$Token = $env:ORBIT_API_TOKEN
if (Test-Path $TokenFile) {
    $Token = (Get-Content -Raw -Path $TokenFile).Trim()
}
if (-not $Token) {
    throw "No hay token local: pasa -TokenFile <ruta> o define ORBIT_API_TOKEN."
}
if ($Token -notmatch '^[0-9a-fA-F]{64}$') {
    throw "El token local debe tener 64 caracteres hexadecimales."
}
if ($Api -notmatch '^http://(127\.0\.0\.1|localhost|\[::1\]):\d+/?$') {
    throw "La API debe ser local (http://127.0.0.1:<puerto>)."
}
if ($Profile -ne "" -and $Profile -notmatch '^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$') {
    throw "Nombre de perfil de Hermes inválido."
}

$hermesHome = Join-Path $env:LOCALAPPDATA "hermes"
if ($Profile -ne "") {
    $hermesHome = Join-Path $hermesHome (Join-Path "profiles" $Profile)
}
$hookDir = Join-Path $hermesHome (Join-Path "hooks" "orbit-telegram")
New-Item -ItemType Directory -Force -Path $hookDir | Out-Null

$source = $PSScriptRoot
foreach ($file in @("HOOK.yaml", "handler.py")) {
    Copy-Item -Force (Join-Path $source $file) (Join-Path $hookDir $file)
}

$configDir = Join-Path $env:LOCALAPPDATA "orbit"
New-Item -ItemType Directory -Force -Path $configDir | Out-Null
$configPath = Join-Path $configDir "hermes-hook.json"

$config = [ordered]@{
    api_url       = $Api.TrimEnd("/")
    token         = $Token
    chat_ids      = @($Chat)
    hermes_target = $HermesTarget
}
# UTF-8 sin BOM y ACL solo para el usuario actual.
[System.IO.File]::WriteAllText($configPath, ($config | ConvertTo-Json -Depth 4), [System.Text.UTF8Encoding]::new($false))
& icacls.exe $configPath /inheritance:r /grant:r "$($env:USERNAME):(F)" | Out-Null

Write-Host "Gancho instalado en $hookDir"
Write-Host "Configuración privada en $configPath"
Write-Host "Reinicia el gateway de Hermes para que cargue el gancho:"
Write-Host "  hermes gateway restart   (o detén y vuelve a lanzar 'hermes gateway run')"
