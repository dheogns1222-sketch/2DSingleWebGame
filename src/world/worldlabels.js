// 월드 위에 뜨는 글자(NPC 이름·상호작용 안내)를 캔버스가 아니라 DOM으로 그린다.
// 캔버스(480×270)에 작은 글자를 그리면 정수 배율로 키울 때 뭉개진다 → 화면 해상도 그대로인 DOM이 다른 UI와 같은 선명도.
const ROOT_ID = 'wlabels';

function root() {
  let r = document.getElementById(ROOT_ID);
  if (!r) {
    r = document.createElement('div');
    r.id = ROOT_ID;
    const hud = document.getElementById('hud') || document.body;
    hud.insertBefore(r, hud.firstChild); // HUD·대화창보다 아래
  }
  return r;
}

/** 라벨 요소 하나 만들기. cls: 'wl-name' | 'wl-pop' */
export function makeLabel(cls, html = '') {
  const el = document.createElement('div');
  el.className = 'wl ' + cls;
  el.innerHTML = html;
  root().appendChild(el);
  return el;
}

/** 월드 좌표(wx, wy)를 화면 좌표로. 카메라 스크롤·캔버스 배율 반영 */
export function worldToScreen(scene, wx, wy) {
  const cv = scene.game.canvas, rect = cv.getBoundingClientRect(), cam = scene.cameras.main;
  const s = rect.width / cam.width;
  return { x: rect.left + (wx - cam.worldView.x) * s, y: rect.top + (wy - cam.worldView.y) * s, s, rect };
}

/**
 * 라벨을 월드 좌표에 붙인다. ax/ay = 라벨 기준점(0~1, 0.5,1 = 가운데 아래).
 * 반환: 화면 기준 라벨 사각형 {left, right}
 */
export function placeLabel(scene, el, wx, wy, ax = 0.5, ay = 1) {
  const p = worldToScreen(scene, wx, wy);
  const w = el.offsetWidth, h = el.offsetHeight;
  const left = Math.round(p.x - w * ax), top = Math.round(p.y - h * ay);
  el.style.transform = `translate(${left}px, ${top}px)`;
  return { left, right: left + w, rect: p.rect, s: p.s };
}

export function removeLabel(el) { if (el && el.parentNode) el.parentNode.removeChild(el); }
