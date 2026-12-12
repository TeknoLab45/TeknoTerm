# Geliştirme ortamı — Windows VM (WinVMAgent)

Hazırlandı: 2026-12-12 (TEK-783). Bu makinede GPU yok; yalnızca derleme/kontrol yapılır.

## Kurulu araçlar
- Node v24.22.1, npm 11.19.1 (önceden vardı)
- MSVC Build Tools 2022 (`C:\BuildTools2022`, önceden vardı)
- Rust stable 1.100.1 (`x86_64-pc-windows-msvc`), rustup ile kullanıcı dizinine (`%USERPROFILE%\.cargo`)
- NASM 3.02 taşınabilir (`%USERPROFILE%\tools\nasm\nasm-3.02`) — `aws-lc-sys` (russh bağımlılığı) derlemesi için gerekir

## Kullanım
PATH'e `%USERPROFILE%\.cargo\bin` ve NASM klasörü eklenmelidir:

    $env:Path="$env:USERPROFILE\.cargo\bin;$env:USERPROFILE\tools\nasm\nasm-3.02;$env:Path"

- `npm ci` → bağımlılıklar
- `npm run build` → tsc + vite (geçti)
- `cd src-tauri; cargo check` → geçti (~25 sn, önbellekli)
- `npm run tauri dev` / `tauri build` bu ortamda denenmedi.

## Bilinen
- `src-tauri/Cargo.lock` repoda izlenmiyor; cargo üretir.
- russh 0.54.5 için "future incompat" uyarısı var (zararsız).
