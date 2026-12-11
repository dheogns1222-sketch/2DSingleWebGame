# 실행기 exe 두 개를 다시 만든다(실행기.cs를 고쳤을 때만). 결과: 저장소 맨 위 폴더의 '[개발] …exe', '[배포] …exe'
# 사용: powershell -ExecutionPolicy Bypass -File 앱만들기\실행기_다시만들기.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$csc = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
foreach ($n in @('[개발] 테스트 앱 바탕화면에 만들기', '[배포] 정식 앱 바탕화면에 만들기')) {
  & $csc /nologo /target:exe /codepage:65001 "/win32icon:$(Join-Path $root 'launcher\icon.ico')" "/out:$(Join-Path $root ($n + '.exe'))" (Join-Path $PSScriptRoot '실행기.cs')
  if ($LASTEXITCODE -ne 0) { throw "csc 실패: $n" }
  "만듦: $n.exe"
}
