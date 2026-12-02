# 바탕화면 실행기 exe를 현재 package.json 버전으로 다시 빌드하고 바로가기를 갱신한다.
# 사용: powershell -ExecutionPolicy Bypass -File tools\build-launcher.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$ver = (Get-Content "$root\package.json" -Raw | ConvertFrom-Json).version
$src = Get-Content "$root\launcher\Launcher.cs" -Raw -Encoding UTF8
$tmp = Join-Path $env:TEMP "Launcher_$ver.cs"
[IO.File]::WriteAllText($tmp, $src.Replace('__VER__', $ver), [Text.UTF8Encoding]::new($true))
$exe = "$root\launcher\CauldronApprentice.exe"
& "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /codepage:65001 "/win32icon:$root\launcher\icon.ico" /r:System.Windows.Forms.dll "/out:$exe" $tmp
if ($LASTEXITCODE -ne 0) { throw "csc 실패" }
$desk = [Environment]::GetFolderPath('Desktop')
$ws = New-Object -ComObject WScript.Shell
$lnk = $ws.CreateShortcut("$desk\솥의 견습생.lnk")
$lnk.TargetPath = $exe
$lnk.WorkingDirectory = "$root\launcher"
$lnk.IconLocation = "$exe,0"
$lnk.Description = "솥의 견습생 v$ver"
$lnk.Save()
"실행기 v$ver 빌드 완료: $exe"
