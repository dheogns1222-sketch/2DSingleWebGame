// I-41: legacy() 테마 필드가 줄 주석 뒤에 붙어 사라졌던 회귀 방지 (v3.6.1~v3.6.7)
import test from 'node:test';
import assert from 'node:assert/strict';
import { THEMES } from '../src/maps/index.js';

test('타일셋 테마는 위험칸·다리·울타리·집 타일을 모두 가진다 (I-41)', () => {
  for (const [name, t] of Object.entries(THEMES)) {
    if (t.atlas !== 'tiles') continue;
    for (const k of ['hazA', 'hazB', 'bridge', 'fence', 'house']) assert.ok(t[k] != null, `${name}.${k} 없음`);
  }
});
