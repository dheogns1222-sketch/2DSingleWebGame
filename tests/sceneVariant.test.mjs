// 엔딩 컷 분기: 성당 종을 고쳤으면(invest_3) 종 줄만 바뀌고 원본은 그대로
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENES, SCENE_VARIANTS, sceneFor } from '../src/story/scenes.js';

test('invest_3이면 엔딩 종 줄 교체, 아니면 원본 그대로', () => {
  for (const [id, [si, li, line]] of Object.entries(SCENE_VARIANTS.invest_3)) {
    const orig = SCENES[id][si].lines[li];
    assert.match(orig, /종/);
    assert.equal(sceneFor(id, SCENES[id], {})[si].lines[li], orig);
    const v = sceneFor(id, SCENES[id], { invest_3: true });
    assert.equal(v[si].lines[li], line);
    assert.notEqual(line, orig);
    assert.ok(!line.startsWith('__'), '자리표시 남음');
    assert.equal(SCENES[id][si].lines[li], orig, '원본 불변');
  }
});
