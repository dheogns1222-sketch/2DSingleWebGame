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
