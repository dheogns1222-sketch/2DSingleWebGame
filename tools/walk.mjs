// 정지 스프라이트(pl_*0.png)에서 걷기 2번째 프레임(pl_*1.png)을 만든다.
// 정면/뒷면: 아래쪽 다리 줄을 좌우 반전(발 바꿈) + 몸통 1px 위로. 옆면: 다리 줄을 1px 앞뒤로 엇갈림 + 1px 위로.
import sharp from 'sharp';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '../assets/sprites');

for (const face of ['down', 'up', 'side']) {
  const src = join(DIR, `pl_${face}0.png`);
  const { data, info } = await sharp(src).raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, C = info.channels;
  const out = Buffer.alloc(data.length);
  const legs = Math.round(H * 0.25); // 아래 25%를 다리로 본다
  const px = (buf, x, y) => buf.subarray((y * W + x) * C, (y * W + x) * C + C);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let sx = x, sy = y;
      if (y >= H - legs) {
        if (face === 'side') sx = x + ((y - (H - legs)) % 2 ? 1 : -1);
        else sx = W - 1 - x;
      } else sy = Math.min(H - legs - 1, y + 1); // 몸통 1px 들썩
      if (sx < 0 || sx >= W) continue;
      px(out, x, y).set(px(data, sx, sy));
    }
  await sharp(out, { raw: { width: W, height: H, channels: C } }).png().toFile(join(DIR, `pl_${face}1.png`));
  console.log('walk', face);
}
