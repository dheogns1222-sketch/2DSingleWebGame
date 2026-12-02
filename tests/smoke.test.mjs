// 테스트 러너 연결 확인용 스모크 테스트 (node:test + node:assert, 외부 의존성 없음)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expToNext } from '../src/data.js';

test('expToNext(1) 은 18', () => {
  assert.equal(expToNext(1), 18);
});
