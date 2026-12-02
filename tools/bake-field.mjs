// 들판 grid를 genWorld() 결과로 구워 src/maps/field.js에 기록한다.
// 사용: node tools/bake-field.mjs  (worldgen 변경 후 재실행; field.js 자체는 worldgen을 import하지 않음)
import { writeFileSync, readFileSync } from 'node:fs';
import { genWorld } from '../src/worldgen.js';

const out = new URL('../src/maps/field.js', import.meta.url);
const src = readFileSync(out, 'utf8');
const a = src.indexOf('// BAKE:START\n'), b = src.indexOf('    // BAKE:END');
if (a < 0 || b < 0) throw new Error('BAKE 마커를 찾지 못함');
const rows = genWorld().map((r) => `    '${r}',\n`).join('');
writeFileSync(out, src.slice(0, a) + '// BAKE:START\n' + rows + src.slice(b));
console.log('baked', genWorld().length, 'rows');
