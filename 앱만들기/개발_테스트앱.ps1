# [개발] 테스트 앱 바탕화면에 만들기
# 이 폴더(dev 브랜치)를 GitHub dev 최신으로 받고 → 개발 명령이 든 테스트 앱 exe를 바탕화면에 만든다.
# 실행: 저장소 맨 위 폴더의 '[개발] 테스트 앱 바탕화면에 만들기.exe' 더블클릭
#       (직접 실행: powershell -ExecutionPolicy Bypass -File 앱만들기\개발_테스트앱.ps1)
# 바탕화면 결과: '솥의 견습생 vX.Y.Z (테스트).exe' + '솥의 견습생 테스트 빌드 안내.txt' (tools\build-launcher-test.ps1 그대로 사용)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$root = Split-Path -Parent $PSScriptRoot
$env:Path = "C:\Program Files\nodejs;" + $env:Path
$logDir = Join-Path $PSScriptRoot 'logs'
New-Item -ItemType Directory -Force $logDir | Out-Null
$log = Join-Path $logDir ('개발-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.log')
Start-Transcript -Path $log | Out-Null
$ok = $false

# 외장하드 폴더는 소유자 검사에 걸리므로 safe.directory=* 로 실행한다
function Invoke-Git([string]$Dir, [string[]]$GitArgs) {
  $out = & git.exe -c safe.directory=* -C $Dir @GitArgs
  if ($LASTEXITCODE -ne 0) { throw ('git ' + ($GitArgs -join ' ') + ' 실패') }
  return $out
}

try {
  Write-Host '[1/4] 브랜치와 변경 확인'
  $branch = "$(Invoke-Git $root @('branch', '--show-current'))".Trim()
  if ($branch -ne 'dev') { throw "이 폴더는 dev 브랜치여야 합니다. 현재: $branch" }
  # index.html은 빌드 결과물이라 매번 다시 만든다 → 남은 변경은 GitHub 것으로 되돌려 pull이 멈추지 않게 한다(I-37)
  if (Invoke-Git $root @('status', '--porcelain', '--', 'index.html')) {
    Write-Host '  index.html(빌드 결과물) 변경을 GitHub 것으로 되돌립니다.'
    Invoke-Git $root @('restore', '--', 'index.html') | Out-Null
  }
  $dirty = Invoke-Git $root @('status', '--porcelain', '--untracked-files=no')
  if ($dirty) { throw ("커밋하지 않은 변경이 있어 멈춥니다. 정리한 뒤 다시 실행하세요.`n" + ($dirty -join "`n")) }

  Write-Host '[2/4] GitHub dev 최신 받기'
  Invoke-Git $root @('fetch', 'origin') | Out-Null
  Invoke-Git $root @('pull', '--ff-only', 'origin', 'dev') | Write-Host

  Write-Host '[3/4] 패키지 확인 (바뀌었을 때만 npm ci)'
  $stamp = Join-Path $root 'node_modules\.package-lock.json'
  if (-not (Test-Path $stamp) -or (Get-Item (Join-Path $root 'package-lock.json')).LastWriteTime -gt (Get-Item $stamp).LastWriteTime) {
    Push-Location $root
    try { npm ci; if ($LASTEXITCODE -ne 0) { throw 'npm ci 실패' } } finally { Pop-Location }
  }

  Write-Host '[4/4] 테스트 앱 빌드 (바탕화면)'
  & (Join-Path $root 'tools\build-launcher-test.ps1')

  # 판정은 내용 기준(git diff --quiet: 0 = 같음, 1 = 다름). 줄바꿈만 다른 경우는 같은 것으로 본다(I-38)
  & git.exe -c safe.directory=* -C $root diff --quiet -- index.html
  if ($LASTEXITCODE -ne 0) { Write-Warning '새로 빌드한 index.html이 GitHub 것과 다릅니다(I-35). 이 폴더에서 커밋하지 말고 알려 주세요.' }
  else { Write-Host 'index.html이 GitHub 것과 같습니다(I-35 확인).' }
  $ver = (Get-Content (Join-Path $root 'package.json') -Raw | ConvertFrom-Json).version
  Write-Host "완료: 개발 v$ver 테스트 앱이 바탕화면에 있습니다." -ForegroundColor Green
  $ok = $true
} catch {
  Write-Host "실패: $_" -ForegroundColor Red
} finally {
  Stop-Transcript | Out-Null
  Write-Host "기록 파일: $log"
  Read-Host '엔터를 누르면 창이 닫힙니다' | Out-Null
}
if (-not $ok) { exit 1 }
