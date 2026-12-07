// 빌드 산출물 검증: 폰트 4종 base64 내장 + 크기 상한
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';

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
