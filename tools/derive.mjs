// 분할된 스프라이트에서 파생 이미지를 만든다 (VARCO 시트에 없는 아이콘 보충)
import sharp from 'sharp';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '../assets/sprites');
// 연금 화로 스킬 아이콘 = 모닥불 스프라이트 확대
await sharp(join(DIR, 'campfire.png')).resize(24, 24, { kernel: 'nearest' }).toFile(join(DIR, 'icon_brazier.png'));
console.log('icon_brazier');
