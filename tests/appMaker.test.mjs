// 바탕화면 앱 만들기(앱만들기/): Windows PowerShell 5.1이 한글을 읽도록 BOM, 실행기 exe 존재, 배포 스크립트가 바꿔 끼우는 경로가 실행기 소스에 실제로 있는지
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const ps = ['앱만들기/개발_테스트앱.ps1', '앱만들기/배포_정식앱.ps1', '앱만들기/실행기_다시만들기.ps1'];

test('스크립트는 UTF-8 BOM(Windows PowerShell 5.1 한글)', () => {
  for (const f of ps) assert.deepEqual([...readFileSync(f).subarray(0, 3)], [0xef, 0xbb, 0xbf], f);
});

test('맨 위 폴더에 실행기 exe 두 개, 실행기가 고르는 스크립트 이름과 일치', () => {
  for (const f of ['[개발] 테스트 앱 바탕화면에 만들기.exe', '[배포] 정식 앱 바탕화면에 만들기.exe']) assert.ok(existsSync(f), f);
  const cs = readFileSync('앱만들기/실행기.cs', 'utf8');
  assert.ok(cs.includes('"[배포]"') && cs.includes('배포_정식앱.ps1') && cs.includes('개발_테스트앱.ps1'));
});

test('개발 앱은 기존 테스트 빌드 스크립트를, 배포 앱은 Launcher.cs의 게임 폴더 경로를 바꿔 끼운다', () => {
  assert.ok(readFileSync(ps[0], 'utf8').includes('tools\\build-launcher-test.ps1'));
  const live = readFileSync(ps[1], 'utf8');
  const marker = live.match(/\$marker = '([^']+)'/)[1];
  assert.ok(readFileSync('launcher/Launcher.cs', 'utf8').includes(marker), '실행기 소스의 GameDir 경로가 바뀌면 배포 스크립트도 고칠 것');
});

test('index.html은 LF 고정(.gitattributes), 개발 실행기는 시작할 때 index.html 변경을 되돌린다 (I-37)', () => {
  assert.match(readFileSync('.gitattributes', 'utf8'), /^index\.html text eol=lf$/m);
  assert.ok(readFileSync(ps[0], 'utf8').includes("@('restore', '--', 'index.html')"));
});
