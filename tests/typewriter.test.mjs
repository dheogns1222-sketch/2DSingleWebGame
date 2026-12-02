import test from 'node:test';
import assert from 'node:assert/strict';
import { typedCount, normLine } from '../src/ui/typewriter.js';

test('타자기 글자 수: 30자/초, 범위 클램프', () => {
  assert.equal(typedCount(10, 0), 0);
  assert.equal(typedCount(100, 0.5), 15);
  assert.equal(typedCount(10, 5), 10);
  assert.equal(typedCount(10, -1), 0);
});
test('대사 정규화: 문자열·객체 모두 text 보장', () => {
  assert.deepEqual(normLine('안녕'), { text: '안녕' });
  assert.equal(normLine({ who: '뭉치', text: 'x', face: 'happy' }).face, 'happy');
});
