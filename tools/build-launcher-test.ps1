# 테스트 빌드: 게임 빌드 → 바탕화면에 '솥의 견습생 vX.Y.Z (테스트).exe' (이 폴더 index.dev.html = 개발 명령 포함 빌드를 Edge 앱 창으로, 저장 데이터는 테스트 전용)
# 이전 버전 테스트 exe는 지운다. 이슈 수정·기능 개선·추가가 끝날 때마다 실행.
# 사용: powershell -ExecutionPolicy Bypass -File tools\build-launcher-test.ps1 [-Run]
param([switch]$Run)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$env:Path = "C:\Program Files\nodejs;" + $env:Path
Push-Location $root; npm run build | Select-Object -Last 1; npm run build:dev | Select-Object -Last 1; Pop-Location
$ver = (Get-Content "$root\package.json" -Raw | ConvertFrom-Json).version
$src = (Get-Content "$root\launcher\Launcher.cs" -Raw -Encoding UTF8).Replace('__VER__', $ver).Replace('D:\개인 프로젝트\2D Web game', $root).Replace('%LOCALAPPDATA%\CauldronApprentice"', '%LOCALAPPDATA%\CauldronApprenticeTest"').Replace('Path.Combine(GameDir, "index.html")', 'Path.Combine(GameDir, "index.dev.html")').Replace('[assembly: AssemblyTitle("솥의 견습생")]', '[assembly: AssemblyTitle("솥의 견습생 (테스트)")]')
$tmp = Join-Path $env:TEMP "LauncherTest_$ver.cs"
[IO.File]::WriteAllText($tmp, $src, [Text.UTF8Encoding]::new($true))
$desk = [Environment]::GetFolderPath('Desktop')
$exe = "$desk\솥의 견습생 v$ver (테스트).exe"
Get-ChildItem $desk -Filter "솥의 견습생 v* (테스트).exe" | Where-Object { $_.FullName -ne $exe } | Remove-Item -Force
& "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /codepage:65001 "/win32icon:$root\launcher\icon.ico" /r:System.Windows.Forms.dll "/out:$exe" $tmp
if ($LASTEXITCODE -ne 0) { throw "csc 실패" }
# 바탕화면 안내 메모(개발 명령 사용법·히스토리): docs/dev/TEST_BUILD_GUIDE.md → 같은 경로에 덮어쓰기
$memo = "$desk\솥의 견습생 테스트 빌드 안내.txt"
$guide = Get-Content "$root\docs\dev\TEST_BUILD_GUIDE.md" -Raw -Encoding UTF8
$head = "현재 테스트 빌드: v$ver  (갱신 $(Get-Date -Format 'yyyy-MM-dd HH:mm'))`r`n실행 파일: $exe`r`n`r`n"
$text = ($head + $guide) -replace "`r?`n", "`r`n"
[IO.File]::WriteAllText($memo, $text, [Text.UTF8Encoding]::new($true))
"테스트 빌드 v$ver → $exe"
"안내 메모 → $memo"
if ($Run) { Start-Process $exe }
