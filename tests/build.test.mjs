// 빌드 산출물 검증: 폰트 4종 base64 내장 + 크기 상한
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, statSync } from 'node:fs';

test('빌드 후 @font-face 4개·Galmuri11 포함·15MB 미만', { timeout: 120000 }, () => {
  execSync('npm run build', { stdio: 'pipe' });
  const html = readFileSync('index.html', 'utf8');
  assert.equal((html.match(/@font-face/g) || []).length, 4);
  assert.ok(html.includes('Galmuri11'));
  assert.ok(statSync('index.html').size < 15 * 1024 * 1024);
});

test("출시 빌드에는 개발 명령·디버그 훅이 없고, 개발 빌드에만 있다", { timeout: 180000 }, () => {
  execSync("npm run build", { stdio: "pipe" });
  const rel = readFileSync("index.html", "utf8");
  for (const m of ["devbar", "__dbgSkill", "DEV BUILD", "dev_cauldron"]) assert.ok(!rel.includes(m), "출시 빌드에 남음: " + m);
  execSync("npm run build:dev", { stdio: "pipe" });
  const dev = readFileSync("index.dev.html", "utf8");
  assert.ok(dev.includes("devbar") && dev.includes("__dbgSkill"));
});

test('내장 이미지·소리 순서가 이름순으로 고정 (OS마다 같은 index.html)', { timeout: 120000 }, () => {
  execSync('npm run build', { stdio: 'pipe' });
  const html = readFileSync('index.html', 'utf8');
  for (const kind of ['image/png', 'audio/ogg']) {
    const keys = [...html.matchAll(new RegExp(`"([^"]{1,80})":"data:${kind.replace('/', '\\/')};base64,`, 'g'))].map((m) => m[1]);
    assert.ok(keys.length > 0, kind + ' 없음');
    assert.deepEqual(keys, [...keys].sort(), kind + ' 순서가 정렬되지 않음');
  }
});

test('소스가 CRLF로 꺼내져 있어도(Windows autocrlf) 빌드 결과는 LF로 같다 (I-38)', { timeout: 120000 }, async () => {
  const { mkdtempSync, mkdirSync, cpSync, symlinkSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join, resolve } = await import('node:path');
  const root = resolve('.');
  const tmp = mkdtempSync(join(tmpdir(), 'crlf-build-'));
  try {
    mkdirSync(join(tmp, 'tools'));
    cpSync(join(root, 'tools/build.mjs'), join(tmp, 'tools/build.mjs'));
    cpSync(join(root, 'src'), join(tmp, 'src'), { recursive: true });
    for (const f of ['src/style.css', 'src/index.template.html']) {
      const lf = readFileSync(join(root, f), 'utf8').replace(/\r\n/g, '\n');
      writeFileSync(join(tmp, f), lf.replace(/\n/g, '\r\n'));
    }
    // Windows는 일반 심볼릭 링크에 관리자 권한이 필요(EPERM) → 폴더는 junction, 파일은 복사
    for (const f of ['assets', 'node_modules']) symlinkSync(join(root, f), join(tmp, f), 'junction');
    cpSync(join(root, 'package.json'), join(tmp, 'package.json'));
    execSync('node tools/build.mjs', { cwd: tmp, stdio: 'pipe' });
    const out = readFileSync(join(tmp, 'index.html'), 'utf8');
    assert.ok(!out.includes('\r'), '빌드 결과에 CR이 남음');
    execSync('npm run build', { stdio: 'pipe' });
    assert.equal(out, readFileSync('index.html', 'utf8'), 'CRLF 소스 빌드와 LF 소스 빌드가 다름');
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});
