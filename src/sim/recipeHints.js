// 단계형 레시피 힌트 (순수) — recipes[id] = 공개된 재료 수(0~n), n이면 해금
import { RECIPES, ITEMS } from '../data.js';

/** 공개 상태 문자열 예: "약초 + ?" (0개면 "???") */
export function hintText(r, lv) {
  if (!lv) return '???';
  return r.in.map((m, i) => (i < lv ? ITEMS[m].name : '?')).join(' + ');
}

/** 힌트 amount만큼 재료 공개. unlocked는 이번 호출로 처음 해금될 때만 true */
export function giveHint(s, id, amount = 1) {
  const r = RECIPES.find((x) => x.id === id);
  if (!r) return { changed: false, level: 0, unlocked: false, shown: '' };
  const n = r.in.length;
  const cur = s.recipes[id] || 0;
  const level = Math.min(n, cur + amount);
  s.recipes[id] = level;
  return { changed: level > cur, level, unlocked: cur < n && level >= n, shown: hintText(r, level) };
}

/** 아는 조합 = 해금(재료 전부 공개) 또는 제작해 봄 */
export function isKnown(s, r) {
  return (s.recipes[r.id] || 0) >= r.in.length || !!(s.brewed && s.brewed[r.id]);
}
