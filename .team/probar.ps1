# Abre la app de escritorio con la rama de un PR, sin tocar la copia principal.
# Uso: pwsh C:/Users/mvale/Documents/orbit/.team/probar.ps1 <rama>
param([Parameter(Mandatory)][string]$Rama)
$ErrorActionPreference = "Stop"
$wt = "C:/Users/mvale/Documents/orbit-wt/t23-preview"
git -C C:/Users/mvale/Documents/orbit fetch -q origin $Rama
git -C $wt checkout -q --detach "origin/$Rama"
Remove-Item "$wt/apps/desktop/.env.local","$wt/apps/desktop/vite.preview.config.ts" -ErrorAction SilentlyContinue
Copy-Item C:/Users/mvale/Documents/orbit/.env "$wt/.env" -Force  # clave de Groq (ignorado por git, no se imprime)
Set-Location $wt
pnpm install --frozen-lockfile
$env:CARGO_TARGET_DIR = "C:/Users/mvale/Documents/orbit/target"
$env:CARGO_INCREMENTAL = "0"
Write-Host "Abriendo Orbit de escritorio con $Rama ($(git rev-parse --short HEAD))..."
pnpm --filter desktop tauri dev
