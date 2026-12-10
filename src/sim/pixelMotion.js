// 도트 움직임 보조(Phaser 없이 검사 가능). 도트 1개 = 화면 정수 픽셀 규칙: 배율은 base 그대로 두고 위치·원점만 정수 픽셀로 옮긴다.

/** 출렁임 값 k(-1~1 근처) → 화면 픽셀 들썩임(-1·0·1). |k|가 th 이상일 때만 1px */
export function bobPx(k, th = 0.5) { return k >= th ? -1 : k <= -th ? 1 : 0; }

/**
 * 숨쉬기: 비정수 스케일(0.94/1.06) 대신 1px 들썩임. 배율은 base로 고정하고, 그림만 원점(originY)을 옮겨 화면 1px 위아래로.
 * o: setScale·setOrigin·originX·originY·height를 가진 객체. k: 출렁임(-1~1)
 */
export function pixelBob(o, base, k) {
  if (o._oy0 === undefined) o._oy0 = o.originY;
  if (o.scaleX !== base || o.scaleY !== base) o.setScale(base);
  const dy = bobPx(k), h = (o.height || 1) * base;
  o.setOrigin(o.originX, o._oy0 - dy / h); // 화면 dy px(정수)만큼 그림 이동
  return dy;
}

/** 도트 정수 스쿼시: 출렁임(k)을 화면 픽셀 단위로 반올림해 배율을 정한다(16px → 15·16·17px). 비정수 배율로 도트 행이 들쭉날쭉 끊기지 않게 */
export function pixelSquash(o, base, k) {
  const w = o.width || 1, h = o.height || 1;
  o.setScale(Math.max(1, Math.round(w * base * (1 + k))) / w, Math.max(1, Math.round(h * base * (1 - k))) / h);
}

/** 강조 펄스 단계(정수 픽셀): 0.15배 같은 비정수 확대 트윈 대신 몸 크기를 +2px → +1px → 0 으로 끊어 키운다. 반환: [ [지연ms, 키울 px], ... ] */
export function pulseSteps(ms) { return [[0, 2], [ms * 0.5, 1], [ms, 0]]; }
/** w×h px 그림(배율 bx·by)을 화면에서 +px만큼 키우는 배율 — 결과 화면 크기가 정수 px */
export function growScale(w, h, bx, by, px) { return [Math.round(w * bx + px) / w, Math.round(h * by + px) / h]; }

/** 도트 점선 고리: 반지름 R(정수 px) 둘레의 정수 좌표 점들. on개 찍고 off개 건너뛴다(중복 좌표 제거) */
export function dotRing(R, on = 2, off = 1) {
  R = Math.max(1, Math.round(R));
  const n = Math.max(8, Math.round(2 * Math.PI * R)), seen = new Set(), out = [];
  for (let i = 0; i < n; i++) {
    if (i % (on + off) >= on) continue;
    const a = (i / n) * Math.PI * 2, x = Math.round(Math.cos(a) * R), y = Math.round(Math.sin(a) * R), k = x + ',' + y;
    if (!seen.has(k)) { seen.add(k); out.push([x, y]); }
  }
  return out;
}
