// 데미지 숫자: 화면 해상도 DOM(선명) · 원소 색 · 같은 원소 연속타는 한 숫자로 누적.
// 다른 원소로 때리면 이전 누적은 떠오르며 사라지고, 새 원소 색으로 새 누적을 시작한다.
import { ELEMENTS, ASPECTS } from '../data/elements.js';
import { worldToScreen } from './worldlabels.js';

const HOLD = 1.1;      // 같은 원소 연속타를 합치는 시간(초)
const CAP = 18;        // 화면에 동시에 떠 있는 숫자 상한(시야 방해 방지)
// 원소 색(설계안 4.1·8.1 4단계): 트리 갈래가 아니라 스킬 element 기준. 비전(arcane)은 부속성(그림자·마력·시간) 색, 중독 틱 = 독 색
export const ELEM_COLOR = {
  ...Object.fromEntries(Object.entries(ASPECTS).map(([k, a]) => [k, a.num])),
  ...Object.fromEntries(Object.entries(ELEMENTS).map(([k, e]) => [k, e.num])),
  basic: '#f4f6f7',
};

/** 피해 원소: 스킬이 있으면 그 element(비전은 aspect), 없으면 색 힌트(중독 틱) 또는 기본 공격 */
export function elemOf(sk, colorHint) {
  if (sk && sk.element) return sk.element === 'arcane' && sk.aspect ? sk.aspect : sk.element;
  if (colorHint === '#c39bd3') return 'poison';
  return 'basic';
}

function root() {
  let r = document.getElementById('dmgnums');
  if (!r) {
    r = document.createElement('div'); r.id = 'dmgnums';
    const hud = document.getElementById('hud') || document.body;
    hud.insertBefore(r, hud.firstChild);
  }
  return r;
}

/** scene에 붙는 상태: live = [{target, elem, sum, el, t, x, y, gone}] */
export function dmgShow(scene, target, amt, elem) {
  const D = (scene._dmg ||= { live: [] });
  const now = scene.time.now / 1000;
  let cur = target._dmgAcc;
  if (cur && !cur.gone && cur.elem === elem && now - cur.t < HOLD) {
    cur.sum += amt; cur.t = now; cur.hits++;
    cur.el.textContent = Math.round(cur.sum);
    cur.el.classList.remove('pop'); void cur.el.offsetWidth; cur.el.classList.add('pop'); // 누적될 때마다 살짝 튐
    return;
  }
  if (cur && !cur.gone) release(cur); // 원소가 바뀌거나 시간이 지나면 이전 숫자는 떠나보낸다
  if (D.live.filter((x) => !x.gone).length >= CAP) { const old = D.live.find((x) => !x.gone); if (old) release(old); }
  const el = document.createElement('div');
  el.className = 'dmg pop' + (elem === 'basic' ? ' basic' : '');
  el.style.setProperty('--c', ELEM_COLOR[elem] || '#fff');
  el.textContent = Math.round(amt);
  root().appendChild(el);
  cur = { target, elem, sum: amt, el, t: now, hits: 1, x: target.x, y: target.y - (target.isBoss ? 22 : 10), side: (D.side = -(D.side || 1)) };
  target._dmgAcc = cur;
  D.live.push(cur);
}

function release(c) {
  c.gone = true;
  c.el.classList.add('out');
  setTimeout(() => c.el.remove(), 500);
}

/** 매 프레임: 대상 머리 위를 따라가고, 일정 시간 맞지 않으면 떠나보낸다 */
export function dmgTick(scene) {
  const D = scene._dmg;
  if (!D || !D.live.length) return;
  const now = scene.time.now / 1000;
  for (const c of D.live) {
    if (c.gone) continue;
    if (c.target.active) { c.x = c.target.x; c.y = c.target.y - (c.target.isBoss ? 22 : 10); }
    const p = worldToScreen(scene, c.x + c.side * 6, c.y);
    c.el.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -100%)`;
    if (now - c.t > HOLD || !c.target.active && now - c.t > 0.35) release(c);
  }
  D.live = D.live.filter((c) => !c.gone || c.el.isConnected);
}

/** 맵 이동 시 모두 정리 */
export function dmgClear(scene) {
  const D = scene._dmg;
  if (!D) return;
  for (const c of D.live) c.el.remove();
  D.live = [];
}

/** 한 번 떠오르고 사라지는 글자(플레이어 피격·회복·방어 등) — 같은 DOM 스타일 */
/** 같은 상태 글자 중복 판정(순수): 최근 글자 목록 R에 같은 text가 가로 40·세로 24px 안(원래 위치 기준)에 있으면 true. 화면 px 기준(배율 3에서 몹 간격 14px = 42px라 64로) */
export function labelDup(R, text, x, y) {
  return R.some((q) => q.text === String(text) && Math.abs(q.x - x) < 192 && Math.abs((q.y0 ?? q.y) - y) < 96);
}

export function floatOnce(scene, x, y, text, color = '#ffffff') {
  const el = document.createElement('div');
  const lab = !/^[+-]?\d/.test(String(text)); // 상태 글자(기절·빙결 등)는 배경판
  el.className = 'dmg pop small' + (lab ? ' lab' : '');
  el.style.setProperty('--c', color);
  el.textContent = text;
  root().appendChild(el);
  const p = worldToScreen(scene, x, y);
  // 겹침 회피: 0.6초 안·가로 40px 안에 먼저 뜬 글자가 있으면 한 줄(16px)씩 위로
  const now = scene.time.now, R = (scene._fo ||= []).filter((q) => now - q.t < 600);
  // 같은 상태 글자가 0.6초 안·근처(화면 64px)에 이미 떠 있으면 새로 띄우지 않는다(여러 마리 동시 기절 → '기절' 3단 탑)
  if (lab && labelDup(R, text, p.x, p.y)) { el.remove(); return; }
  let py = Math.round(p.y);
  while (R.some((q) => Math.abs(q.x - p.x) < 40 && Math.abs(q.y - py) < 14)) py -= 16;
  R.push({ t: now, x: p.x, y: py, y0: p.y, text: lab ? String(text) : null }); scene._fo = R;
  el.style.transform = `translate(${Math.round(p.x)}px, ${py}px) translate(-50%, -100%)`;
  setTimeout(() => el.classList.add('out'), 450);
  setTimeout(() => el.remove(), 950);
}
