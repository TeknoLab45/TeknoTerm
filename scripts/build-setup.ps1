<#
 TeknoTerm kurucusunu üretir: dist-setup\TeknoTerm_<sürüm>_x64-setup.exe
 1) npm run tauri build  -> iç NSIS kurulum dosyası (src-tauri\target\release\bundle\nsis)
 2) cargo build --release --manifest-path setup\Cargo.toml  (iç NSIS'i gömer, arayüzü gösterir)
 Yerelde ve CI'da aynı betik kullanılır. Kökten çalıştırın: pwsh scripts/build-setup.ps1
 -SkipInner: iç NSIS zaten üretilmişse (aynı sürüm) yeniden derlemez.
#>
param([switch]$SkipInner)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$conf = Get-Content (Join-Path $root 'src-tauri/tauri.conf.json') -Raw | ConvertFrom-Json
$ver = $conf.version
$innerDir = Join-Path $root 'src-tauri/target/release/bundle/nsis'
$inner = Join-Path $innerDir "TeknoTerm_${ver}_x64-setup.exe"

if (-not $SkipInner -or -not (Test-Path $inner)) {
  Write-Host "==> Iç NSIS paketi derleniyor ($ver)"
  if (Test-Path $innerDir) { Remove-Item $innerDir -Recurse -Force }
  npm run tauri build -- --ci
  if ($LASTEXITCODE -ne 0) { throw "tauri build basarisiz ($LASTEXITCODE)" }
}
if (-not (Test-Path $inner)) { throw "Iç NSIS bulunamadi: $inner" }

Write-Host "==> Setup derleniyor"
$env:TEKNOTERM_PAYLOAD = $inner
cargo build --release --manifest-path setup/Cargo.toml
if ($LASTEXITCODE -ne 0) { throw "setup derlemesi basarisiz ($LASTEXITCODE)" }

$out = Join-Path $root 'dist-setup'
New-Item -ItemType Directory -Force $out | Out-Null
$dest = Join-Path $out "TeknoTerm_${ver}_x64-setup.exe"
Copy-Item (Join-Path $root 'setup/target/release/teknoterm-setup.exe') $dest -Force
$mb = [math]::Round((Get-Item $dest).Length / 1MB, 2)
Write-Host "==> Hazir: $dest ($mb MB)"
