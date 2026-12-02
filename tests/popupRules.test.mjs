import test from 'node:test';
import assert from 'node:assert/strict';
import { createToastQueue } from '../src/ui/popupRules.js';

const mk = () => createToastQueue({ max: 4, ttl: 2.6 });

test('가득 차면 낮은 우선순위·오래된 것부터 제거', () => {
  const q = mk();
  q.push('a', 'loot'); q.push('b', 'loot'); q.push('c', 'combat'); q.push('d', 'system');
  q.push('e', 'system');
  const t = q.tick(0).map((x) => x.text);
  assert.deepEqual(t, ['b', 'c', 'd', 'e']);
  q.push('f', 'combat');
  assert.deepEqual(q.tick(0).map((x) => x.text), ['c', 'd', 'e', 'f']);
});

test('1초 내 같은 text+channel은 ×N 합치기', () => {
  const q = mk();
  q.push('+ 약초', 'loot'); q.tick(0.5); q.push('+ 약초', 'loot');
  let l = q.tick(0);
  assert.equal(l.length, 1);
  assert.equal(l[0].label, '+ 약초 ×2');
  q.tick(1.2); q.push('+ 약초', 'loot'); // 1초 초과면 새 토스트
  assert.equal(q.tick(0).length, 2);
  q.push('x', 'system'); q.push('x', 'combat'); // 채널 다르면 합치지 않음
  assert.equal(q.tick(0).filter((t) => t.text === 'x').length, 2);
});

test('ttl 후 제거', () => {
  const q = mk();
  q.push('a', 'system');
  assert.equal(q.tick(2.5).length, 1);
  assert.equal(q.tick(0.2).length, 0);
});

test('pauseWhile 동안 만료 안 되고 빈 배열, 해제 시 재개', () => {
  const q = mk();
  q.push('a', 'loot');
  q.pauseWhile(true);
  assert.deepEqual(q.tick(10), []);
  q.pauseWhile(false);
  assert.equal(q.tick(1).length, 1);
  assert.equal(q.tick(2).length, 0);
});
