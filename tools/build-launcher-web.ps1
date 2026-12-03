# 배포판(Render URL) 실행기 exe를 현재 package.json 버전으로 빌드하고 바탕화면 바로가기를 만든다.
# 사용: powershell -ExecutionPolicy Bypass -File tools\build-launcher-web.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$ver = (Get-Content "$root\package.json" -Raw | ConvertFrom-Json).version
$src = Get-Content "$root\launcher\LauncherWeb.cs" -Raw -Encoding UTF8
$tmp = Join-Path $env:TEMP "LauncherWeb_$ver.cs"
[IO.File]::WriteAllText($tmp, $src.Replace('__VER__', $ver), [Text.UTF8Encoding]::new($true))
$exe = "$root\launcher\CauldronApprentice_Web.exe"
& "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /codepage:65001 "/win32icon:$root\launcher\icon.ico" "/out:$exe" $tmp
if ($LASTEXITCODE -ne 0) { throw "csc 실패" }
# 버전별 사본을 바탕화면에 남겨 히스토리 추적
$desk = [Environment]::GetFolderPath('Desktop')
$copy = "$desk\솥의 견습생 v$ver (배포판).exe"
Copy-Item $exe $copy -Force
"배포판 실행기 v$ver 빌드 완료: $copy"
