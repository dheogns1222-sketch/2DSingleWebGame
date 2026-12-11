// 자리표시 픽셀아트: 코드로 그린 스프라이트/타일.
// 단계 2에서 VARCO 이미지(assets/sprites/<key>.png)가 있으면 빌드 때 window.EMBED에 들어가고, 그걸 우선 쓴다.

const PAL = {
  '.': null,
  p: '#6b3fa0', P: '#4a2a75', h: '#8a4b2a', f: '#f2c9a0', e: '#2a1d3a', r: '#2a9d8f', R: '#1f7368',
  b: '#e9c46a', l: '#3a2e4a', s: '#1d1a2a', w: '#ffffff', k: '#111111',
  g: '#7bd389', G: '#4fa463', v: '#8e7cc3', V: '#5e4f94', m: '#e74c3c', M: '#b03a2e', y: '#f7dc6f',
  o: '#e67e22', O: '#a84300', c: '#a0785a', C: '#6d4c35', t: '#bfc9ff', T: '#7f8bd6', n: '#2c3e50',
  a: '#95a5a6', A: '#5d6d7e', u: '#5dade2', U: '#2e86c1', z: '#f5b7b1',
};

const PLAYER_DOWN = [
  '....pppp....',
  '...pPppPp...',
  '..pppppppp..',
  '.pppppppppp.',
  '...hffffh...',
  '...feffef...',
  '...ffffff...',
  '....rrrr....',
  '...rrrrrr...',
  '..frrbbrrf..',
  '...rRrrRr...',
  '...rrrrrr...',
  '...RrrrrR...',
  '....l..l....',
  '....l..l....',
  '...ss..ss...',
];
const PLAYER_UP = PLAYER_DOWN.map((row, i) => (i >= 4 && i <= 6 ? '...hhhhhh...' : row));
const PLAYER_SIDE = [
  '....pppp....',
  '...pPpppp...',
  '..pppppppp..',
  '.ppppppppppp',
  '...hhffff...',
  '...hhffef...',
  '...hhffff...',
  '....rrrr....',
  '...rrrrrr...',
  '...rrbbrrf..',
  '...rRrrRr...',
  '...rrrrrr...',
  '...RrrrrR...',
  '....l..l....',
  '....l..l....',
  '...ss..ss...',
];
const walk = (frames) => frames.map((r, i) => (i === 13 ? '...l....l...' : i === 14 ? '...l....l...' : i === 15 ? '..ss....ss..' : r));

const MERCHANT = PLAYER_DOWN.map((r) => r.replace(/p/g, 'm').replace(/P/g, 'M').replace(/r/g, 'y').replace(/R/g, 'o'));

const SLIME = [
  '................', '................', '................', '................',
  '................', '......gggg......', '....gggggggg....', '...gggwggggwg...',
  '..ggggkggggkggg.', '..gggggggggggg..', '.gggggggggggggg.', '.gGgggggggggggG.',
  '.GGgggggggggggGG', '..GGGGGGGGGGGG..', '................', '................',
];
const BAT = [
  '................', '................', '................', '................',
  'v..............v', 'vv....vVVv....vv', 'vvv..vVVVVv..vvv', 'vVvvvVwVVwVvvvVv',
  '.vVVVVkVVkVVVVv.', '..vVVVVVVVVVVv..', '...vv.VVVV.vv...', '.......VV.......',
  '................', '................', '................', '................',
];
const SHROOM = [
  '................', '................', '.....mmmmmm.....', '...mmmwmmmmwm...',
  '..mmwwmmmmmwwmm.', '..mmmmmmmmmmmmm.', '.mmmmmwmmmmmmmm.', '.MMMMMMMMMMMMMM.',
  '....ffffffff....', '....fkffffkf....', '....ffffffff....', '.....ffffff.....',
  '.....ffffff.....', '....ff....ff....', '................', '................',
];
const IMP = [
  '................', '...o........o...', '...oo......oo...', '....oooooooo....',
  '...oooooooooo...', '...oowkoowkoo...', '...oooooooooo...', '....ooOOOOoo....',
  '.....oooooo.....', '...oooooooooo...', '..oo.oooooo.oo..', '.....oooooo.....',
  '.....oo..oo.....', '....OO....OO....', '................', '................',
];
const BEETLE = [
  '................', '................', '................', '.....cccccc.....',
  '...ccCccccCcc...', '..cccCccccCccc..', '.ccccCccccCcccc.', '.cccccCccCccccc.',
  '.ccccccCCcccccc.', '.CccccccccccccC.', 'k.CCCCCCCCCCCC.k', '.kk.kwk..kwk.kk.',
  '..k..kk..kk..k..', '................', '................', '................',
];
const GHOST = [
  '................', '.....tttttt.....', '....tttttttt....', '...tttttttttt...',
  '...ttkktttkkt...', '...ttkktttkkt...', '...tttttttttt...', '...ttttkkttttt..',
  '..tttttttttttt..', '..tttttttttttt..', '..TttttttttttT..', '..TTttTttTttTT..',
  '..T.TT.TT.TT.T..', '................', '................', '................',
];
const GOLEM = [
  '................', '.....aaaaaa.....', '....aAaaaaAa....', '....aaoaaoaa....',
  '..aaaaaaaaaaaa..', '.aaAaaOOOOaaAaa.', '.aaaaOooooOaaaa.', '.aAaaOooooOaaAa.',
  '.aaaaaOOOOaaaaa.', '..aaaaaaaaaaaa..', '...aaa....aaa...', '...aAa....aAa...',
  '..aaaa....aaaa..', '................', '................', '................',
];
const PRIEST = [
  '.......VV.......', '......VVVV......', '.....VVVVVV.....', '....VVkkkkVV....',
  '....VkmkkmkV....', '....VVkkkkVV....', '...VVVVVVVVVV...', '..VVVyVVVVyVVV..',
  '..VVVVVyyVVVVV..', '..VVVVVVVVVVVV..', '..VVVVVVVVVVVV..', '..VVVVVVVVVVVV..',
  '..VVVVVVVVVVVV..', '..VVVV.VV.VVVV..', '................', '................',
];
const CAULDRON = [
  '................', '................', '...u..u...u.....', '....uu..uu......',
  '..kkkkkkkkkkkk..', '.knnnuuuuuunnnk.', '.kuuUUuuUUuuuuk.', '.knnnnnnnnnnnnk.',
  '..knnnnnnnnnnk..', '..knnnnnnnnnnk..', '...knnnnnnnnk...', '....kkkkkkkk....',
  '....k......k....', '...kk......kk...', '................', '................',
];

function addMap(scene, key, rows, scale = 1, palette = PAL) {
  if (scene.textures.exists(key)) return;
  const h = rows.length, w = rows[0].length;
  const cv = scene.textures.createCanvas(key, w * scale, h * scale);
  const ctx = cv.getContext();
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = palette[rows[y][x]];
      if (!c) continue;
      ctx.fillStyle = c;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  cv.refresh();
}

function canvasTex(scene, key, w, h, draw) {
  if (scene.textures.exists(key)) return;
  const cv = scene.textures.createCanvas(key, w, h);
  draw(cv.getContext(), w, h);
  cv.refresh();
}

// 결정적 난수 (타일 무늬가 매번 같도록)
function rng(seed) {
  let a = seed >>> 0;
  return () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function tile(ctx, i, base, dots, opt = {}) {
  const R = rng(i * 97 + 13);
  const x0 = i * 16;
  ctx.fillStyle = base;
  ctx.fillRect(x0, 0, 16, 16);
  for (let n = 0; n < (opt.count || 14); n++) {
    ctx.fillStyle = dots[Math.floor(R() * dots.length)];
    ctx.fillRect(x0 + Math.floor(R() * 16), Math.floor(R() * 16), opt.size || 1, opt.size || 1);
  }
  if (opt.brick) {
    ctx.fillStyle = opt.brick;
    for (let y = 0; y < 16; y += 4) {
      ctx.fillRect(x0, y, 16, 1);
      const off = (y / 4) % 2 ? 4 : 0;
      for (let x = off; x < 16; x += 8) ctx.fillRect(x0 + x, y, 1, 4);
    }
  }
  if (opt.tree) {
    ctx.fillStyle = '#1e5631';
    ctx.beginPath(); ctx.arc(x0 + 8, 7, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2e7d32';
    ctx.beginPath(); ctx.arc(x0 + 6, 6, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5d4037';
    ctx.fillRect(x0 + 7, 12, 2, 4);
  }
  if (opt.wave) {
    ctx.fillStyle = opt.wave;
    ctx.fillRect(x0 + 2, 5, 4, 1); ctx.fillRect(x0 + 9, 11, 4, 1);
  }
}

export const TILE_COUNT = 19;
function makeTiles(scene) {
  canvasTex(scene, 'tiles', 16 * TILE_COUNT, 16, (ctx) => {
    tile(ctx, 0, '#5a9e4b', ['#4d8a40', '#6cb35a', '#80c46a']);          // 풀
    tile(ctx, 1, '#c9a66b', ['#b89358', '#d8b77c'], { count: 10 });      // 길
    tile(ctx, 2, '#5a9e4b', ['#4d8a40'], { tree: true, count: 4 });      // 나무(벽)
    tile(ctx, 3, '#2e86c1', ['#3498db', '#5dade2'], { wave: '#aed6f1' }); // 물
    tile(ctx, 4, '#3d4f3a', ['#465c42', '#34452f', '#5b7a4a']);           // 동굴 바닥
    tile(ctx, 5, '#24301f', ['#1b2417', '#2f3d28'], { brick: '#151c11' }); // 동굴 벽
    tile(ctx, 6, '#c0392b', ['#e67e22', '#f39c12', '#922b21'], { wave: '#f9e79f' }); // 용암
    tile(ctx, 7, '#4a3b33', ['#5a483e', '#3b2f29', '#6b2d1e']);           // 광산 바닥
    tile(ctx, 8, '#2b211c', ['#3b2e27', '#1f1814'], { brick: '#140f0c' }); // 광산 벽
    tile(ctx, 9, '#34304a', ['#3e3957', '#2b283d'], { brick: '#29253a' }); // 성당 바닥
    tile(ctx, 10, '#1a1726', ['#241f36', '#120f1b'], { brick: '#0b0a12' }); // 성당 벽
    tile(ctx, 11, '#8d5a3b', ['#a0694a', '#6e432b'], { brick: '#5a3420' }); // 집 벽
    tile(ctx, 12, '#9a9a9a', ['#b0b0b0', '#7f7f7f'], { brick: '#6e6e6e' }); // 마을 돌길
    tile(ctx, 13, '#5a9e4b', ['#e74c3c', '#f1c40f', '#3498db', '#6cb35a']);  // 꽃밭
    tile(ctx, 14, '#41553d', ['#4d6848', '#34452f']);                        // 동굴 변형
    tile(ctx, 15, '#4f3f36', ['#5a483e', '#6b2d1e']);                        // 광산 변형
    tile(ctx, 16, '#3a3552', ['#463f60'], { brick: '#2b283d' });            // 성당 변형
    tile(ctx, 17, '#8d6e4f', ['#a0805f'], { brick: '#6d4c35' });            // 다리
    tile(ctx, 18, '#5a9e4b', ['#6d4c35'], { brick: '#6d4c35' });            // 울타리
  });
}

// 테마 타일셋(tiles_<테마>) 자리표시 — VARCO 이미지가 없으면 기존 tiles의 칸을 고정 인덱스 규약(0~15)에 맞춰 복사한다
const THEME_FALLBACK = {
  //          0 1 2  3 4  5 6 7  8 9 10 11 12 13 14 15
  forest:    [0, 0, 13, 1, 1, 2, 2, 2, 3, 3, 17, 18, 13, 0, 13, 0],
  town:      [0, 13, 0, 12, 12, 11, 11, 11, 3, 3, 17, 18, 13, 0, 13, 0],
  volcano:   [7, 15, 7, 7, 15, 8, 8, 8, 6, 6, 17, 18, 15, 8, 15, 7],
  cathedral: [9, 16, 9, 9, 16, 10, 10, 10, 3, 3, 17, 18, 16, 10, 16, 9],
};
function makeThemeTiles(scene) {
  const src = scene.textures.get('tiles').getSourceImage();
  for (const [theme, idx] of Object.entries(THEME_FALLBACK)) {
    canvasTex(scene, 'tiles_' + theme, 256, 16, (ctx) => idx.forEach((t, i) => ctx.drawImage(src, t * 16, 0, 16, 16, i * 16, 0, 16, 16)));
  }
}

function makeObjects(scene) {
  addMap(scene, 'cauldron', CAULDRON);
  canvasTex(scene, 'bed', 16, 16, (c) => {
    c.fillStyle = '#6d4c35'; c.fillRect(1, 3, 14, 12);
    c.fillStyle = '#e8e8e8'; c.fillRect(2, 4, 12, 4);
    c.fillStyle = '#c0392b'; c.fillRect(2, 8, 12, 6);
  });
  canvasTex(scene, 'sign', 16, 16, (c) => {
    c.fillStyle = '#6d4c35'; c.fillRect(7, 8, 2, 8);
    c.fillStyle = '#a0785a'; c.fillRect(2, 2, 12, 8);
    c.fillStyle = '#6d4c35'; c.fillRect(4, 4, 8, 1); c.fillRect(4, 6, 6, 1);
  });
  canvasTex(scene, 'portal', 16, 16, (c) => {
    c.fillStyle = '#2c2c34'; c.fillRect(1, 1, 14, 15);
    c.fillStyle = '#0d0d12'; c.fillRect(4, 4, 8, 12);
    c.fillStyle = '#8e44ad'; c.fillRect(5, 6, 6, 10);
    c.fillStyle = '#c39bd3'; c.fillRect(7, 8, 2, 6);
  });
  canvasTex(scene, 'portal_lock', 16, 16, (c) => {
    c.fillStyle = '#2c2c34'; c.fillRect(1, 1, 14, 15);
    c.fillStyle = '#0d0d12'; c.fillRect(4, 4, 8, 12);
    c.fillStyle = '#7f8c8d'; for (let x = 4; x < 12; x += 3) c.fillRect(x, 4, 1, 12);
  });
  canvasTex(scene, 'exit', 16, 16, (c) => {
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(0, 0, 16, 16);
    c.fillStyle = '#ffffff'; c.fillRect(7, 3, 2, 8); c.fillRect(5, 9, 6, 2); c.fillRect(6, 11, 4, 1); c.fillRect(7, 12, 2, 1);
  });
  canvasTex(scene, 'herb_node', 16, 16, (c) => {
    c.fillStyle = '#2e7d32'; c.fillRect(3, 8, 2, 6); c.fillRect(7, 5, 2, 9); c.fillRect(11, 7, 2, 7);
    c.fillStyle = '#7bd389'; c.fillRect(2, 7, 4, 2); c.fillRect(6, 4, 4, 2); c.fillRect(10, 6, 4, 2);
  });
  canvasTex(scene, 'water_node', 16, 16, (c) => {
    c.fillStyle = '#6d4c35'; c.fillRect(3, 6, 10, 9);
    c.fillStyle = '#5dade2'; c.fillRect(4, 7, 8, 3);
    c.fillStyle = '#8d6e63'; c.fillRect(2, 5, 12, 1);
  });
  for (const [k, col] of [['flower0', '#e74c3c'], ['flower1', '#f1c40f'], ['flower2', '#3498db']]) {
    canvasTex(scene, k, 16, 16, (c) => {
      c.fillStyle = '#2e7d32'; c.fillRect(7, 8, 2, 8);
      c.fillStyle = col; c.fillRect(4, 3, 8, 6); c.fillRect(6, 1, 4, 10);
      c.fillStyle = '#fff3a0'; c.fillRect(7, 5, 2, 2);
    });
  }
  canvasTex(scene, 'crystal', 16, 16, (c) => {
    c.fillStyle = '#4a4a6a'; c.fillRect(5, 2, 6, 12); c.fillRect(3, 6, 10, 6);
    c.fillStyle = '#6c6c8a'; c.fillRect(6, 3, 2, 9);
  });
  canvasTex(scene, 'crystal_on', 16, 16, (c) => {
    c.fillStyle = '#fff3a0'; c.fillRect(5, 2, 6, 12); c.fillRect(3, 6, 10, 6);
    c.fillStyle = '#ffffff'; c.fillRect(6, 3, 2, 9);
  });
  canvasTex(scene, 'rock', 16, 16, (c) => {
    c.fillStyle = '#7b241c'; c.fillRect(1, 2, 14, 13);
    c.fillStyle = '#e67e22'; c.fillRect(3, 5, 3, 1); c.fillRect(9, 9, 4, 1); c.fillRect(5, 12, 2, 1);
    c.fillStyle = '#4a1510'; c.fillRect(1, 14, 14, 1);
  });
  canvasTex(scene, 'gate', 16, 16, (c) => {
    c.fillStyle = '#2c3e50'; c.fillRect(0, 0, 16, 16);
    c.fillStyle = '#95a5a6'; for (let x = 1; x < 16; x += 4) c.fillRect(x, 0, 2, 16);
    c.fillStyle = '#c39bd3'; c.fillRect(6, 6, 4, 4);
  });
  // 장식·상자
  canvasTex(scene, 'deco_field', 16, 16, (c) => {
    c.fillStyle = '#1e5631'; c.beginPath(); c.arc(8, 9, 6, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#2e7d32'; c.beginPath(); c.arc(6, 8, 4, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#e74c3c'; c.fillRect(9, 6, 2, 2); c.fillRect(5, 11, 2, 2);
  });
  canvasTex(scene, 'deco_cave', 16, 16, (c) => {
    c.fillStyle = '#4a5a44'; c.beginPath(); c.moveTo(3, 15); c.lineTo(8, 1); c.lineTo(13, 15); c.fill();
    c.fillStyle = '#6b8a5a'; c.fillRect(7, 4, 2, 9);
    c.fillStyle = '#9be37a'; c.fillRect(4, 13, 2, 2); c.fillRect(11, 12, 2, 2);
  });
  canvasTex(scene, 'deco_mine', 16, 16, (c) => {
    c.fillStyle = '#6d4c35'; c.fillRect(2, 3, 12, 12);
    c.fillStyle = '#8d6e4f'; c.fillRect(3, 4, 10, 10);
    c.fillStyle = '#5a3a24'; c.fillRect(2, 8, 12, 1); c.fillRect(7, 3, 1, 12);
  });
  canvasTex(scene, 'deco_church', 16, 16, (c) => {
    c.fillStyle = '#2b2840'; c.fillRect(4, 0, 8, 16);
    c.fillStyle = '#4a4466'; c.fillRect(5, 1, 2, 14); c.fillRect(3, 0, 10, 2); c.fillRect(3, 14, 10, 2);
  });
  canvasTex(scene, 'torch', 16, 16, (c) => {
    c.fillStyle = '#5d4037'; c.fillRect(7, 7, 2, 9);
    c.fillStyle = '#e67e22'; c.fillRect(6, 3, 4, 5);
    c.fillStyle = '#f9e79f'; c.fillRect(7, 4, 2, 3);
  });
  canvasTex(scene, 'chest', 16, 16, (c) => {
    c.fillStyle = '#6d4c35'; c.fillRect(2, 5, 12, 10);
    c.fillStyle = '#8d6e4f'; c.fillRect(3, 6, 10, 3);
    c.fillStyle = '#f1c40f'; c.fillRect(2, 9, 12, 1); c.fillRect(7, 8, 2, 3);
  });
  canvasTex(scene, 'chest_open', 16, 16, (c) => {
    c.fillStyle = '#6d4c35'; c.fillRect(2, 8, 12, 7); c.fillRect(2, 2, 12, 4);
    c.fillStyle = '#1a1208'; c.fillRect(3, 8, 10, 3);
    c.fillStyle = '#f1c40f'; c.fillRect(2, 11, 12, 1);
  });
  // 스킬 설치물
  canvasTex(scene, 'mine', 12, 12, (c) => {
    c.fillStyle = '#4a235a'; c.beginPath(); c.arc(6, 7, 5, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#c39bd3'; c.fillRect(3, 5, 2, 2); c.fillRect(7, 3, 2, 2); c.fillRect(8, 7, 2, 2);
    c.fillStyle = '#f5eef8'; c.fillRect(5, 1, 2, 2);
  });
  canvasTex(scene, 'totem', 14, 18, (c) => {
    c.fillStyle = '#3b2f29'; c.fillRect(3, 6, 8, 12);
    c.fillStyle = '#ff5733'; c.fillRect(4, 8, 6, 2); c.fillRect(4, 12, 6, 2);
    c.fillStyle = '#f39c12'; c.beginPath(); c.moveTo(7, 0); c.lineTo(11, 7); c.lineTo(3, 7); c.fill();
  });
  canvasTex(scene, 'brazier', 14, 16, (c) => {
    c.fillStyle = '#2c3e50'; c.fillRect(2, 8, 10, 6); c.fillRect(4, 14, 2, 2); c.fillRect(8, 14, 2, 2);
    c.fillStyle = '#7f8c8d'; c.fillRect(1, 7, 12, 2);
    c.fillStyle = '#ffb347'; c.fillRect(4, 3, 6, 5); c.fillStyle = '#fff3a0'; c.fillRect(6, 4, 2, 3);
  });
  // 환경 입자 대체(VARCO 이미지가 없을 때)
  for (const [k, col] of [['amb_leaf', '#d35400'], ['amb_firefly', '#fff3a0'], ['amb_ember', '#ff8c42'], ['amb_petal', '#f5b7b1']])
    canvasTex(scene, k, 4, 4, (c) => { c.fillStyle = col; c.fillRect(1, 0, 2, 4); c.fillRect(0, 1, 4, 2); });
  // 투사체·드랍
  canvasTex(scene, 'bolt', 6, 6, (c) => { c.fillStyle = '#9ee7ff'; c.fillRect(1, 1, 4, 4); c.fillStyle = '#fff'; c.fillRect(2, 2, 2, 2); });
  canvasTex(scene, 'ember', 8, 8, (c) => { c.fillStyle = '#e74c3c'; c.fillRect(1, 1, 6, 6); c.fillStyle = '#f39c12'; c.fillRect(2, 2, 4, 4); c.fillStyle = '#fff3a0'; c.fillRect(3, 3, 2, 2); });
  canvasTex(scene, 'ebullet', 6, 6, (c) => { c.fillStyle = '#ff5733'; c.fillRect(0, 1, 6, 4); c.fillRect(1, 0, 4, 6); c.fillStyle = '#ffd1a3'; c.fillRect(2, 2, 2, 2); });
  canvasTex(scene, 'sbullet', 6, 6, (c) => { c.fillStyle = '#8e44ad'; c.fillRect(0, 1, 6, 4); c.fillRect(1, 0, 4, 6); c.fillStyle = '#e8daef'; c.fillRect(2, 2, 2, 2); });
  canvasTex(scene, 'puddle', 24, 14, (c) => { c.fillStyle = 'rgba(155,89,182,0.55)'; c.beginPath(); c.ellipse(12, 7, 12, 7, 0, 0, Math.PI * 2); c.fill(); });
  canvasTex(scene, 'coin', 6, 6, (c) => { c.fillStyle = '#f1c40f'; c.fillRect(1, 0, 4, 6); c.fillRect(0, 1, 6, 4); c.fillStyle = '#fff3a0'; c.fillRect(2, 1, 1, 3); });
  canvasTex(scene, 'drop', 8, 8, (c) => { c.fillStyle = '#ffffff'; c.fillRect(1, 2, 6, 6); c.fillRect(2, 1, 4, 1); c.fillStyle = '#111'; c.fillRect(3, 0, 2, 1); });
  canvasTex(scene, 'shadow', 12, 5, (c) => { c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(6, 2.5, 6, 2.5, 0, 0, Math.PI * 2); c.fill(); });
}

function makeDarkness(scene) {
  for (const [key, r] of [['dark_small', 38], ['dark_big', 120]]) {
    canvasTex(scene, key, 1100, 720, (c, w, h) => {
      c.fillStyle = 'rgba(4,2,10,0.96)';
      c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = 'destination-out';
      const g = c.createRadialGradient(w / 2, h / 2, r * 0.35, w / 2, h / 2, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    });
  }
}

// ── 스킬 투사체·설치물·매설물 도트(코드 도트, 팔레트 tools/palette.json 52색 안에서만)
// 규칙: 속(행 문자열)만 그리고 1px 외곽선은 dotTex가 자동으로 두른다(palette.mjs와 같은 규칙: 4방향 이웃이 칠해진 빈칸).
// 크기는 외곽선 포함 짝수(6·8·10·12) → 90° 회전해도 꼭짓점이 정수 픽셀에 놓인다.
// 방향 탄(shape 'dir'): 키 = 오른쪽(0°), 키_d = 오른쪽 아래(45°). 8방향은 이 둘을 90°씩 돌려 만든다(world/combat.js) — 비스듬한 회전 없음.
// 깜박 탄(shape 'flick'): 키·키1 두 프레임을 번갈아 쓴다.
const SP = {
  // 불
  r: '#db3c2b', o: '#f39831', y: '#fae47c', w: '#f9fbff', R: '#912c2d',
  // 얼음·바람
  B: '#3e74c1', c: '#69a6de', l: '#a3c9ed', a: '#a3f6f4', T: '#4fcdc6', t: '#3f8987',
  // 전격
  Y: '#e5b34b',
  // 그림자·독
  P: '#512f64', m: '#7a59a1', M: '#b38ddf', e: '#e1c3fa', k: '#f080c8',
  // 숲
  G: '#416b3d', g: '#579b4a', n: '#69c562', N: '#a5f58d', b: '#5f3527', d: '#7a4a33',
  // 금속·연금
  D: '#35373e', A: '#60646a', s: '#929498', S: '#c5c8cd', Q: '#a86d3d',
};
const OUTLINE = { fire: '#401d23', ice: '#21283e', wind: '#194547', volt: '#21283e', soul: '#291433', wood: '#1f3e23', metal: '#161325', gray: '#35373e' };
function dotTex(scene, key, rows, ol) {
  if (scene.textures.exists(key)) return;
  const h = rows.length + 2, w = rows[0].length + 2;
  const at = (x, y) => (y >= 0 && y < rows.length && x >= 0 && x < rows[0].length && rows[y][x] !== '.' ? rows[y][x] : null);
  canvasTex(scene, key, w, h, (c) => {
    for (let y = -1; y <= rows.length; y++)
      for (let x = -1; x <= rows[0].length; x++) {
        const ch = at(x, y);
        if (ch) { c.fillStyle = SP[ch]; c.fillRect(x + 1, y + 1, 1, 1); }
        else if (ol && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) { c.fillStyle = ol; c.fillRect(x + 1, y + 1, 1, 1); }
      }
  });
}
function makeSkillArt(scene) {
  // 불씨탄: 불덩이(깜박 2프레임) 8×8 · 화로 포탄 6×6
  dotTex(scene, 'p_fire', ['..rr..', '.roor.', 'royyor', 'roywor', '.roor.', '..rr..'], OUTLINE.fire);
  dotTex(scene, 'p_fire1', ['...r..', '.rror.', 'royyor', 'rowyor', '.roor.', '..rr..'], OUTLINE.fire);
  dotTex(scene, 'p_fire_s', ['.ro.', 'royo', 'oywr', '.or.'], OUTLINE.fire);
  // 얼음 화살 10×6 · 대각 8×8
  dotTex(scene, 'p_arrow', ['B.....l.', '.cccccww', '.BBBBBlw', 'B.....l.'], OUTLINE.ice);
  dotTex(scene, 'p_arrow_d', ['BB....', 'Bcc...', '.ccB..', '..Bcl.', '...lww', '....ww'], OUTLINE.ice);
  // 빙창 12×6 · 대각 10×10 (굵은 결정 촉)
  dotTex(scene, 'p_lance', ['......al..', 'ccccccalww', 'BBBBBBclww', '......cc..'], OUTLINE.ice);
  dotTex(scene, 'p_lance_d', ['B.......', '.Bc.....', '..Bc....', '...Bc...', '....Bcal', '.....aww', '.....lww', '......ww'], OUTLINE.ice);
  // 바람 칼날: 진행 방향으로 볼록한 초승달 6×10 · 대각 8×8
  dotTex(scene, 'p_blade', ['Ta..', '.Ta.', '..Tw', '..aw', '..aw', '..Tw', '.Ta.', 'Ta..'], OUTLINE.wind);
  dotTex(scene, 'p_blade_d', ['.....T', '.....a', '....aw', '...aw.', '.Taw..', 'Tw....'], OUTLINE.wind);
  // 전격 구슬 8×8 (X ↔ + 2프레임 번쩍)
  // 회오리 포탄·회오리 설치: 깔때기 회오리(깜박 2프레임 = 줄무늬가 돌아 보임, 회전 없음) 10×10
  dotTex(scene, 'p_tornado', ['sSNNSSs.', '.NwSSNN.', '.sSNNSs.', '..NwSN..', '..sSNs..', '...NS...', '...sN...', '....s...'], OUTLINE.wind);
  dotTex(scene, 'p_tornado1', ['.sSSNNSs', '.NNSSwN.', '.sSNNSs.', '..NSwN..', '..sNSs..', '...SN...', '...Ns...', '...s....'], OUTLINE.wind);
  // r6 용오름 전용 큰 깔때기 14×14(8×8 회오리 포탄은 탄 판정 19px 안에서 점처럼 보였다)
  dotTex(scene, 'p_twister', ['sSSNNNSSNNs.', '.NNwSSNNSSN.', '.sSSNNSSNNs.', '..NNSSwNNS..', '..sSNNSSNs..', '...NwSSNN...', '...sSNNSs...', '....NSwN....', '....sNSs....', '.....NS.....', '.....sN.....', '......s.....'], OUTLINE.wind);
  dotTex(scene, 'p_twister1', ['.sSSNNNSSNNs', '.NSSNNwSSNN.', '.sNNSSNNSSs.', '..SSNNSSwN..', '..sNNSSNNs..', '...SSNNwS...', '...sNNSSs...', '....SNNS....', '....sSwN....', '.....SN.....', '.....Ns.....', '.....s......'], OUTLINE.wind);
  dotTex(scene, 'p_spark',['Y....Y', '.YyyY.', '.ywwy.', '.ywwy.', '.YyyY.', 'Y....Y'], OUTLINE.volt);
  dotTex(scene, 'p_spark1', ['..YY..', '..yy..', 'YywwyY', 'YywwyY', '..yy..', '..YY..'], OUTLINE.volt);
  // 영혼 흡수: 보라 넋 구슬 8×8 (꼬리 흔들림 2프레임)
  dotTex(scene, 'p_soul', ['..mm..', '.mMMm.', 'mMewMm', 'mMweMm', '.mMMm.', '..m...'], OUTLINE.soul);
  dotTex(scene, 'p_soul1', ['..mm..', '.mMMm.', 'mMewMm', 'mMweMm', '.mMMm.', '...m..'], OUTLINE.soul);
  // 파편(흰 결정, 스킬 색으로 물들임) 4×4
  dotTex(scene, 'p_shard', ['wS', 'Sw'], OUTLINE.gray);
  // 매설물 12×12: 번개(금속 판 + 번개), 가시(덤불), 연금 폭탄(심지), 포자(보라 버섯 알)
  dotTex(scene, 'mine_shock', ['...DDDD...', '.DDAAAADD.', '.DAAAYyAD.', 'DAAAYyAAAD', 'DAAYyyyYAD', 'DAAAYyYAAD', 'DAAAyYAAAD', '.DAAyAAAD.', '.DDAAAADD.', '...DDDD...'], OUTLINE.metal);
  // 연쇄 기절 지뢰: 번개 덫(mine_shock)과 구분되는 2겹 코일(설계안 4.4)
  dotTex(scene, 'mine_chain', ['...DDDD...', '.DDAAAADD.', '.DYyyyyYD.', 'DAYAAAAYAD', 'DAAYyyYAAD', 'DAYAAAAYAD', 'DAAYyyYAAD', '.DAAlAAAD.', '.DDAAAADD.', '...DDDD...'], OUTLINE.metal);
  dotTex(scene, 'mine_thorn', ['....g.....', '.g..gn..g.', '..gGGGng..', '.gGddddGg.', 'nGddGdddGn', '.GdddGddG.', '.gGddddGg.', '..gGGGGg..', '.g..ng..g.', '.....g....'], OUTLINE.wood);
  dotTex(scene, 'mine_bomb', ['.......Qy.', '......Q...', '...DDDD...', '..DSsDDD..', '.DsDDDDDD.', '.DDDDDDDD.', '.YYYYYYYY.', '.DDDDDDDD.', '..DDDDDD..', '...DDDD...'], OUTLINE.metal);
  dotTex(scene, 'mine_spore', ['...PPPP...', '.PPmmmmPP.', '.PmemmmnP.', 'PmmmnmmmmP', 'PmmmmmemmP', 'PmnmmmmmmP', '.PmmmemnP.', '.PPmmmmPP.', '...PPPP...', '..........'], OUTLINE.soul);
  // 설치물: 생명의 나무 14×18 · 독꽃 12×12
  dotTex(scene, 'grove_tree', ['....gggg....', '..ggnnnggg..', '.gnnnngnngg.', 'ggnnNggnnngg', 'gnnggggnnggg', 'gggnnngggggG', '.gggnngggnG.', '..GggggGgG..', '....GbbG....', '.....bd.....', '.....bd.....', '.....bd.....', '....bbdd....', '...bb..bb...'], OUTLINE.wood);
  dotTex(scene, 'bloom_flower', ['..PP..PP..', '.PMMPPMMP.', '.PMeMMeMP.', '..PMnnMP..', '.PMMnnMMP.', '.PMeMMeMP.', '..PP..PP..', '....gg....', '...ngg.n..', '..nn.g.nn.'], OUTLINE.wood);
  // 얼음 감옥 덮개 16×16: 가운데는 비워 갇힌 적이 보이게, 바닥·옆에 얼음 결정
  canvasTex(scene, 'ice_cover', 16, 16, (c) => {
    const rows = ['................', '...c......c.....', '..cwc....cwc..c.', '..clc....clc.cwc', '.cllc....cllcclc', '.clc......clc.lc', 'clc........clclc', 'clc.........clc.', 'clc..........lc.', 'clc..........lc.', 'cllc........clc.', 'clllcc....ccllc.', 'clllllccccllllcc', '.clllwllllllwlc.', '..ccllllllllcc..', '....cccccccc....'];
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') { c.fillStyle = SP[ch]; c.fillRect(x, y, 1, 1); } }));
  });
  // 버프 유지 표시: 발밑 1px 타원 고리 24×10(흰색, 스킬 색으로 물들임)
  canvasTex(scene, 'aura_ring', 24, 10, (c) => {
    c.fillStyle = '#f9fbff';
    for (let i = 0; i < 96; i++) { const a = (i / 96) * Math.PI * 2; c.fillRect(Math.round(11.5 + Math.cos(a) * 11.5), Math.round(4.5 + Math.sin(a) * 4.5), 1, 1); }
  });
}

/** 모든 자리표시 텍스처를 만든다. EMBED 이미지가 있으면 그걸 먼저 등록한다. */
export function buildArt(scene) {
  makeTiles(scene);
  makeThemeTiles(scene);
  makeObjects(scene);
  makeSkillArt(scene);
  makeDarkness(scene);
  addMap(scene, 'pl_down0', PLAYER_DOWN); addMap(scene, 'pl_down1', walk(PLAYER_DOWN));
  addMap(scene, 'pl_up0', PLAYER_UP); addMap(scene, 'pl_up1', walk(PLAYER_UP));
  addMap(scene, 'pl_side0', PLAYER_SIDE); addMap(scene, 'pl_side1', walk(PLAYER_SIDE));
  addMap(scene, 'merchant', MERCHANT);
  addMap(scene, 'slime', SLIME); addMap(scene, 'bat', BAT); addMap(scene, 'shroom', SHROOM);
  addMap(scene, 'imp', IMP); addMap(scene, 'beetle', BEETLE); addMap(scene, 'ghost', GHOST);
  addMap(scene, 'boss1', SHROOM.map((r) => r.replace(/m/g, 'v').replace(/M/g, 'V')), 3);
  addMap(scene, 'boss2', GOLEM, 3);
  addMap(scene, 'boss3', PRIEST, 3);
}

/** 빌드에 포함된 VARCO 이미지(base64)를 먼저 텍스처로 등록. 키가 같으면 자리표시를 대신한다. */
export function queueEmbedded(scene) {
  const E = (typeof window !== 'undefined' && window.EMBED) || {};
  for (const [key, uri] of Object.entries(E)) scene.load.image(key, uri);
}
