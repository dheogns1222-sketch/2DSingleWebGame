// 마을 복구 투자 규칙 (순수 함수, Phaser 무관). 표는 data.js VILLAGE_INVEST
import { VILLAGE_INVEST, ITEMS } from '../data.js';

/** 지금 의뢰할 수 있는 다음 투자(단계 순서대로, 이미 한 것 제외). 없으면 null */
export function nextInvest(s) {
  const st = (s.story && s.story.stage) || 0;
  return VILLAGE_INVEST.find((v) => !s.flags[v.flag] && st >= v.stage) || null;
}

/** 모자란 것 목록 [{id, need, have}] (골드는 id 'gold') — 비어 있으면 낼 수 있음 */
export function shortfall(s, v) {
  const out = [];
  if ((s.gold || 0) < v.gold) out.push({ id: 'gold', need: v.gold, have: s.gold || 0 });
  for (const [id, n] of Object.entries(v.mats)) if ((s.inv[id] || 0) < n) out.push({ id, need: n, have: s.inv[id] || 0 });
  return out;
}

/** 비용 문구: "600G · 빛버섯 10" */
export const costText = (v) => [`${v.gold}G`, ...Object.entries(v.mats).map(([id, n]) => `${ITEMS[id].name} ${n}`)].join(' · ');

/** 지불하고 플래그를 켠다. 모자라면 아무것도 바꾸지 않고 false */
export function payInvest(s, v) {
  if (s.flags[v.flag] || shortfall(s, v).length) return false;
  s.gold -= v.gold;
  for (const [id, n] of Object.entries(v.mats)) { s.inv[id] -= n; if (s.inv[id] <= 0) delete s.inv[id]; }
  s.flags[v.flag] = true;
  return true;
}
