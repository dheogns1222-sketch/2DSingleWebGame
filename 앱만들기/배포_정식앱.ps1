# [배포] 정식 앱 바탕화면에 만들기
# 배포본(main)을 옆 폴더 '<이 폴더 이름>_live'에 받아 두고(git worktree) → 정식 앱 exe를 바탕화면에 만든다.
# 정식 앱 = 개발 명령 없음, 정식 저장 데이터(%LOCALAPPDATA%\CauldronApprentice) 사용. dev 폴더는 건드리지 않는다.
# 실행: 저장소 맨 위 폴더의 '[배포] 정식 앱 바탕화면에 만들기.exe' 더블클릭
#       (직접 실행: powershell -ExecutionPolicy Bypass -File 앱만들기\배포_정식앱.ps1)
# 바탕화면 결과: '솥의 견습생 vX.Y.Z (배포본).exe' (이전 배포본 exe는 지움)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$root = Split-Path -Parent $PSScriptRoot
$live = $root + '_live'
$logDir = Join-Path $PSScriptRoot 'logs'
New-Item -ItemType Directory -Force $logDir | Out-Null
$log = Join-Path $logDir ('배포-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.log')
Start-Transcript -Path $log | Out-Null
$ok = $false

function Invoke-Git([string]$Dir, [string[]]$GitArgs) {
  $out = & git.exe -c safe.directory=* -C $Dir @GitArgs
  if ($LASTEXITCODE -ne 0) { throw ('git ' + ($GitArgs -join ' ') + ' 실패') }
  return $out
}

try {
  Write-Host '[1/3] GitHub 최신 받기'
  Invoke-Git $root @('fetch', 'origin') | Out-Null

  if (-not (Test-Path $live)) {
    Write-Host "[2/3] 배포본 폴더 처음 만들기: $live (main)"
    Invoke-Git $root @('worktree', 'add', $live, 'main') | Write-Host
  } else {
    Write-Host "[2/3] 배포본 폴더 갱신: $live"
    $branch = "$(Invoke-Git $live @('branch', '--show-current'))".Trim()
    if ($branch -ne 'main') { throw "배포본 폴더는 main 브랜치여야 합니다. 현재: $branch" }
    $dirty = Invoke-Git $live @('status', '--porcelain', '--untracked-files=no')
    if ($dirty) { throw ("배포본 폴더에 커밋하지 않은 변경이 있어 멈춥니다.`n" + ($dirty -join "`n")) }
    Invoke-Git $live @('pull', '--ff-only', 'origin', 'main') | Write-Host
  }
  if (-not (Test-Path (Join-Path $live 'index.html'))) { throw "배포본 폴더에 index.html이 없습니다: $live" }

  Write-Host '[3/3] 정식 앱 빌드 (바탕화면)'
  $ver = (Get-Content (Join-Path $live 'package.json') -Raw | ConvertFrom-Json).version
  $src = Get-Content (Join-Path $live 'launcher\Launcher.cs') -Raw -Encoding UTF8
  $marker = 'D:\개인 프로젝트\2D Web game'
  if (-not $src.Contains($marker)) { throw 'Launcher.cs에서 게임 폴더 경로를 찾지 못했습니다. 실행기 소스가 바뀌었는지 확인하세요.' }
  # 실행기가 읽을 게임 폴더를 배포본 폴더로 바꿔 끼운다(원본 파일은 그대로)
  $src = $src.Replace('__VER__', $ver).Replace($marker, $live)
  $tmp = Join-Path $env:TEMP "Launcher_live_$ver.cs"
  [IO.File]::WriteAllText($tmp, $src, [Text.UTF8Encoding]::new($true))
  $desk = [Environment]::GetFolderPath('Desktop')
  $exe = Join-Path $desk "솥의 견습생 v$ver (배포본).exe"
  Get-ChildItem $desk -Filter '솥의 견습생 v* (배포본).exe' | Where-Object { $_.FullName -ne $exe } | Remove-Item -Force
  & 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe' /nologo /target:winexe /codepage:65001 "/win32icon:$(Join-Path $live 'launcher\icon.ico')" /r:System.Windows.Forms.dll "/out:$exe" $tmp
  if ($LASTEXITCODE -ne 0) { throw 'csc 실패' }
  Write-Host "완료: 배포본 v$ver 정식 앱 → $exe" -ForegroundColor Green
  $ok = $true
} catch {
  Write-Host "실패: $_" -ForegroundColor Red
} finally {
  Stop-Transcript | Out-Null
  Write-Host "기록 파일: $log"
  Read-Host '엔터를 누르면 창이 닫힙니다' | Out-Null
}
if (-not $ok) { exit 1 }
