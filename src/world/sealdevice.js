// 봉인 문장 장치 (기획논의안 §3 · 사용자 결정 3: A 연동 장치 + B 마지막 단계 카메라)
// 퍼즐방 벽의 문장과 보스방 봉인문 위의 같은 문장이 퍼즐 진행에 맞춰 한 칸씩 점등. 틀리면 꺼짐.
// 마지막 단계: 카메라가 0.8초 동안 봉인문으로 이동 → 마지막 칸·중심 룬 점등·문 해금 → 복귀.
// 규칙·상태는 src/sim/puzzle.js(sealReduce), 여기는 그리기·연출만. 텍스처는 코드로 그린 도트(정수 좌표 fillRect).
import { TILE } from '../data.js';
import { sfx } from '../audio.js';
import { sealTotal, sealInit, sealReduce, sealCells, SEAL_CAM } from '../sim/puzzle.js';

const PW = 26, PH = 24, CX = 13, CY = 12; // 문장판 크기·중심(px)
const C = { line: '#16121f', stone: '#4a4458', hi: '#6a6380', lo: '#353043', rune: '#2a2238', runeOn: '#2ad4c0', sock: '#120e1a' };

function canvasTex(scene, key, w, h, draw) {
  if (scene.textures.exists(key)) return key;
  const cv = scene.textures.createCanvas(key, w, h);
  draw(cv.getContext(), w, h);
  cv.refresh();
  return key;
}
const px = (c, col, x, y, w = 1, h = 1) => { c.fillStyle = col; c.fillRect(x, y, w, h); };

/** 칸 위치: 원 둘레에 위에서부터 시계 방향으로 고르게 */
export function socketXY(total) {
  return Array.from({ length: total }, (_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / total;
    return [Math.round(CX + Math.cos(a) * 7), Math.round(CY + Math.sin(a) * 7)];
  });
}

/** 문장판(칸 수별) — 돌 원판 + 꺼진 홈 + 중심 열쇠 룬 */
function plateTex(scene, total) {
  return canvasTex(scene, 'seal_plate' + total, PW, PH, (c) => {
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
      const d = Math.hypot(x + 0.5 - CX, y + 0.5 - CY);
      if (d > 11.5) continue;
      if (d > 10.5) px(c, C.line, x, y);
      else px(c, y < CY - 4 && d > 8.5 ? C.hi : y > CY + 4 && d > 8.5 ? C.lo : C.stone, x, y);
    }
    // 안쪽 고리
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
      const d = Math.hypot(x + 0.5 - CX, y + 0.5 - CY);
      if (d > 4 && d <= 5) px(c, C.lo, x, y);
    }
    // 중심 룬(열쇠 구멍)
    px(c, C.rune, CX - 1, CY - 3, 3, 3); px(c, C.rune, CX, CY, 1, 3);
    for (const [x, y] of socketXY(total)) { px(c, C.line, x - 2, y - 1, 5, 3); px(c, C.line, x - 1, y - 2, 3, 5); px(c, C.sock, x - 1, y - 1, 3, 3); }
  });
}
/** 켜진 칸(5x5 빛 보석) */
const litTex = (scene) => canvasTex(scene, 'seal_lit', 5, 5, (c) => {
  px(c, '#0e6251', 1, 0, 3, 5); px(c, '#0e6251', 0, 1, 5, 3);
  px(c, C.runeOn, 1, 1, 3, 3); px(c, '#e8fff9', 2, 1, 1, 2);
});
/** 켜진 중심 룬 */
const coreTex = (scene) => canvasTex(scene, 'seal_core', 5, 7, (c) => {
  px(c, '#0e6251', 0, 0, 5, 5); px(c, C.runeOn, 1, 1, 3, 3); px(c, '#e8fff9', 2, 1, 1, 1);
  px(c, '#0e6251', 1, 4, 3, 3); px(c, C.runeOn, 2, 4, 1, 3);
});

/**
 * 상징 오브젝트 텍스처: size<1 이면 원본을 Nearest로 정수 픽셀 크기로 줄인 파생 텍스처(텍셀=월드 1px 유지).
 * 새 그림이 오면(VARCO) 이 함수 대신 그 키를 쓰면 된다.
 */
export function symbolTex(scene, key, size) {
  if (!size || size >= 1 || !scene.textures.exists(key)) return key;
  const k = `${key}_s${Math.round(size * 100)}`;
  const fr = scene.textures.getFrame(key);
  const w = Math.max(1, Math.round(fr.cutWidth * size)), h = Math.max(1, Math.round(fr.cutHeight * size));
  return canvasTex(scene, k, w, h, (c) => {
    c.imageSmoothingEnabled = false;
    c.drawImage(fr.source.image, fr.cutX, fr.cutY, fr.cutWidth, fr.cutHeight, 0, 0, w, h);
  });
}

function makePlate(scene, x, y, total, depth) {
  const plate = scene.add.image(x, y, plateTex(scene, total)).setDepth(depth);
  const lits = socketXY(total).map(([sx, sy]) => scene.add.image(x - CX + sx + 0.5, y - CY + sy + 0.5, litTex(scene)).setDepth(depth + 0.1).setVisible(false));
  const core = scene.add.image(x + 0.5, y - 0.5, coreTex(scene)).setDepth(depth + 0.1).setVisible(false);
  return { plate, lits, core, all: [plate, ...lits, core] };
}

/** 퍼즐방 문장 위치: 맵 puzzle.device [tx,ty] → X 파츠(없으면 바위) 위로 올라가 처음 만나는 벽 칸 */
function roomSpot(scene) {
  const pz = scene.M.puzzle, g = scene.grid;
  if (pz.device) return { x: pz.device[0] * TILE + 8, y: pz.device[1] * TILE + 8 };
  let src = scene.puzzleParts;
  if (!src.length) src = scene.objects.getChildren().filter((o) => o.kind === 'rock');
  if (!src.length) return null;
  const tx = Math.floor(src.reduce((a, o) => a + o.x, 0) / src.length / TILE);
  let ty = Math.floor(src[0].y / TILE);
  if (pz.type === 'rock') ty -= 1; // 바위 칸 바로 위 벽
  else while (ty > 0 && g[ty - 1] && g[ty - 1][tx] !== '#') ty--;
  if (pz.type !== 'rock') ty -= 1;
  return { x: tx * TILE + 8, y: ty * TILE + 8 };
}

/** 맵 로드 직후(파츠·봉인문 배치 뒤) 호출 */
export function buildSeal(scene) {
  scene.seal = null;
  const pz = scene.M.puzzle;
  const total = sealTotal(pz, scene.puzzleParts.length);
  if (!total) return;
  const solved = !!scene.state.flags['puzzle_' + scene.mapId];
  const spot = roomSpot(scene);
  if (!spot) return;
  const S = { st: sealInit(total, solved), room: makePlate(scene, spot.x, spot.y, total, spot.y + 9), gate: null, mapId: scene.mapId };
  // 보스방 봉인문 위의 같은 문장(가운데 문 칸). 풀린 뒤엔 문이 없으니 생략
  const gs = scene.gates.filter((o) => o.active).sort((a, b) => a.y - b.y);
  if (gs.length && !solved) { const m = gs[Math.floor(gs.length / 2)]; S.gate = makePlate(scene, m.x, m.y, total, m.depth + 5); S.gateXY = { x: m.x, y: m.y }; }
  for (const o of S.room.all) scene.objects.add(o);
  if (S.gate) for (const o of S.gate.all) scene.objects.add(o);
  scene.seal = S;
  paint(S, S.room, S.st.lit, solved);
  if (S.gate) paint(S, S.gate, S.st.lit, false);
  if (!solved) breathe(scene, S.room.plate);
}

function breathe(scene, o) { scene.tweens.add({ targets: o, alpha: 0.82, yoyo: true, repeat: -1, duration: 900, ease: 'Sine.easeInOut' }); }

function paint(S, P, lit, core) {
  P.lits.forEach((o, i) => o.setVisible(i < lit).setTint(0xffffff));
  P.core.setVisible(!!core);
}

/** 한 칸 톡 튀며 켜지기 */
function pop(scene, o) {
  o.setVisible(true).setScale(1.6);
  scene.tweens.add({ targets: o, scale: 1, duration: 220, ease: 'Back.easeOut' });
  scene.fx?.spawn('collect', o.x, o.y, { palette: ['#0e6251', '#2ad4c0', '#e8fff9'] });
}

/**
 * 진행 이벤트를 장치에 전달. ev: { type: 'progress', n } | { type: 'reset' } | { type: 'solve' }
 * 반환: 'final' 이면 호출 측이 sealFinale로 마지막 연출을 돌린다. 장치가 없으면 null
 */
export function sealEvent(scene, ev) {
  const S = scene.seal;
  if (!S || S.mapId !== scene.mapId) return null;
  const before = S.st.lit;
  const { st, fx } = sealReduce(S.st, ev);
  S.st = st;
  if (fx === 'light') {
    for (let i = before; i < st.lit; i++) { pop(scene, S.room.lits[i]); if (S.gate) S.gate.lits[i].setVisible(true); }
    sfx('brew');
  } else if (fx === 'off') {
    // 붉게 깜빡이고 꺼진다
    for (const P of [S.room, S.gate]) if (P) for (const o of P.lits) if (o.visible) o.setTint(0xe74c3c);
    scene.time.delayedCall(260, () => { for (const P of [S.room, S.gate]) if (P) paint(S, P, st.lit, false); });
    scene.cameras.main.shake(120, 0.003);
  } else if (fx === 'final') {
    for (let i = before; i < st.total; i++) pop(scene, S.room.lits[i]);
    S.room.core.setVisible(true);
    scene.tweens.killTweensOf(S.room.plate); S.room.plate.setAlpha(1);
    if (S.gate) for (let i = 0; i < st.total - 1; i++) S.gate.lits[i].setVisible(true); // 마지막 칸은 카메라가 도착하면
    sfx('brew');
  }
  return fx;
}

/**
 * 마지막 단계 카메라(B): 봉인문으로 SEAL_CAM.pan(0.8초) → 마지막 칸·중심 룬 점등 + onOpen(문 해금) → 복귀 → onDone.
 * 봉인문 문장이 없으면(풀린 뒤·문 없는 맵) 바로 onOpen·onDone. 맵이 바뀌면 남은 연출을 건너뛴다.
 */
export function sealFinale(scene, onOpen, onDone) {
  const S = scene.seal;
  if (!S || !S.gate || !scene.player) { onOpen(); onDone(); return; }
  const G = S.gate, cam = scene.cameras.main, alive = () => scene.seal === S && scene.mapId === S.mapId;
  const release = () => scene.physics.world.resume(); // 맵이 바뀐 경우 대비(cutscene은 enterMap이 끈다)
  scene.cutscene = true;
  scene.physics.world.pause();
  scene.player.body?.setVelocity?.(0, 0);
  scene.hideHighlight?.(); scene.ui?.prompt?.(null); // 상호작용 팝업이 화면에 떠 있지 않게
  cam.stopFollow();
  cam.pan(Math.round(S.gateXY.x), Math.round(S.gateXY.y), SEAL_CAM.pan, 'Sine.easeInOut', true);
  let opened = false;
  const open = () => { if (!opened) { opened = true; onOpen(); } };
  scene.time.delayedCall(SEAL_CAM.pan, () => {
    if (!alive()) { release(); open(); return onDone(); }
    // 도착: 마지막 칸·중심 룬이 켜진 완성 문장을 잠깐 보여 준다(FX로 가리지 않음)
    const last = G.lits[S.st.total - 1];
    last.setVisible(true).setScale(1.6);
    scene.tweens.add({ targets: last, scale: 1, duration: 220, ease: 'Back.easeOut' });
    G.core.setVisible(true);
    G.plate.setTintFill(0xe8fff9);
    scene.time.delayedCall(90, () => G.plate.active && G.plate.clearTint());
    sfx('brew');
    cam.flash(220, 40, 110, 100);
    scene.time.delayedCall(SEAL_CAM.show, () => {
      if (!alive()) return open();
      open(); // 봉인문 제거·보스 봉인 해제(open이 해금음·흔들림)
      scene.tweens.add({ targets: G.all, alpha: 0, duration: 350, onComplete: () => G.all.forEach((o) => o.destroy()) });
    });
    scene.time.delayedCall(SEAL_CAM.hold, () => {
      if (!alive()) { release(); return onDone(); }
      cam.pan(Math.round(scene.player.x), Math.round(scene.player.y), SEAL_CAM.back, 'Sine.easeInOut', true);
      scene.time.delayedCall(SEAL_CAM.back, () => {
        S.gate = null;
        if (alive()) {
          cam.panEffect.reset();
          cam.startFollow(scene.player, true, 0.15, 0.15);
          scene.cutscene = false;
          scene.physics.world.resume();
        }
        onDone();
      });
    });
  });
}

export { sealCells };
