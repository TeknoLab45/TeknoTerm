# Kurulum görsellerini üretir: sidebar.svg -> sidebar.bmp (164x314), header.svg -> header.bmp (150x57), 24-bit BMP.
# Çalıştırma (depo kökünden):  powershell -ExecutionPolicy Bypass -File src-tauri/installer/build-images.ps1
# Gerekenler: Microsoft Edge (headless ekran görüntüsü) ve Windows PowerShell (System.Drawing). Ek npm bağımlılığı yok.
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing
$dir = $PSScriptRoot
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw "Microsoft Edge bulunamadı" }
$tmp = Join-Path $env:TEMP "teknoterm-installer-img"
New-Item -ItemType Directory -Force $tmp | Out-Null

foreach ($job in @(@{ n = "sidebar"; w = 164; h = 314 }, @{ n = "header"; w = 150; h = 57 })) {
  $svg = Join-Path $dir "$($job.n).svg"
  $html = Join-Path $tmp "$($job.n).html"
  $png = Join-Path $tmp "$($job.n).png"
  $svgUri = ([System.Uri](Resolve-Path $svg).Path).AbsoluteUri
  Set-Content -Path $html -Encoding UTF8 -Value "<!doctype html><html><body style='margin:0;overflow:hidden'><img src='$svgUri' width='$($job.w)' height='$($job.h)' style='display:block'></body></html>"
  if (Test-Path $png) { Remove-Item $png }
  & $edge --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 "--window-size=$($job.w),$($job.h + 300)" "--screenshot=$png" ([System.Uri]$html).AbsoluteUri | Out-Null
  $deadline = (Get-Date).AddSeconds(20)
  while (-not (Test-Path $png) -and (Get-Date) -lt $deadline) { Start-Sleep -Milliseconds 200 }
  if (-not (Test-Path $png)) { throw "$($job.n): ekran görüntüsü alınamadı" }
  Start-Sleep -Milliseconds 300
  $src = [System.Drawing.Image]::FromFile($png)
  $bmp = New-Object System.Drawing.Bitmap($job.w, $job.h, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  # Pencere gerekenden yüksek açılır (başsız Edge görünür alanı kırpabilir); sol üstten tam boyut kırpılır.
  $g.DrawImage($src, (New-Object System.Drawing.Rectangle(0, 0, $job.w, $job.h)), 0, 0, $job.w, $job.h, [System.Drawing.GraphicsUnit]::Pixel)
  $g.Dispose(); $src.Dispose()
  $out = Join-Path $dir "$($job.n).bmp"
  $bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Bmp)
  $bmp.Dispose()
  Write-Host "$($job.n).bmp ($($job.w)x$($job.h)) yazıldı"
}
