// C-1 쿼리 적용: levelDesign 조건 + balance 시뮬레이터로 보스·필드 보스 수치를 계산해 데이터에 반영한다.
// 숫자를 손으로 고치지 말고 levelDesign.js 의 조건(레벨·TTK·피격률·사냥 시간)을 바꾼다. 게임 시작(main.js)과 테스트에서 1회 호출.
import { ENEMIES, BOSSES } from '../data.js';
import { stats } from '../state.js';
import { bossLv, bossKind, regionOfBoss, bossTTKTarget, bossHitTarget, FIELD_BOSS, LT_OF, LORD_OF } from './levelDesign.js';
import { playerAtM, playerDpsM, bossMaxDmg, cpAt, mobAt, hitsToKill, BASIC_CD, REF_LV } from './balance.js';
import { BOSS_EXP_MUL } from './levelDesign.js';
import { expToNext } from '../data.js';
import { REGIONS } from './progression.js';
import { bossDpsMul } from './finalBoss.js';
import { eachStep, patternDpsMul, cutSec } from './bossPattern.js';
// 행동 피해 칸: 일반 = action.dmg, 최종 보스 '증류된 기억'(memory) = action.act.dmg
const dmgHolder = (a) => (a.type === 'memory' && a.act ? a.act : a);

let applied = false;
// act = 모든 실행 단계(연계 단계 포함, bossPattern.eachStep 순서)의 보정 전 dmg
const actDmgs = (d) => { const o = []; eachStep(d, (m) => o.push(dmgHolder(m.action).dmg || 0)); return o; };
const snap = (d) => { if (!d._base) d._base = { hp: d.hp, dmg: d.dmg, exp: d.exp, act: actDmgs(d) }; return d._base; };

/** 지역 일반 몹의 평균 TTK(기본공격 기준 초)·평균 피격률 */
function regionMob(region) {
  const R = REGIONS.find((r) => r.id === region), lv = REF_LV[region], st = stats(playerAtM(lv));
  const ms = R.mobs.map((id) => mobAt(id, lv));
  const ttk = ms.reduce((a, m) => a + hitsToKill(m.hp, lv) * BASIC_CD, 0) / ms.length;
  const pct = ms.reduce((a, m) => a + Math.max(1, m.dmg - st.def * 0.6) / st.hp, 0) / ms.length;
  return { ttk, pct };
}

/** 보스 1명 계산: { lv, ttkT, hp, dmgScale, exp, recCP } */
export function bossQuery(id) {
  const def = BOSSES[id] || ENEMIES[id], b = snap(def);
  const lv = bossLv(id), region = regionOfBoss(id), rm = regionMob(region === 'distillery' ? 'cathedral' : region);
  const ttkT = bossTTKTarget(id, rm.ttk);
  // 실효 배율(최종 보스 추출 페이즈 약점 구간 = finalBoss.bossDpsMul, 가중치 패턴의 이동·분신·어둠 손실 = bossPattern.patternDpsMul)과
  // 전환 연출 시간(bossPattern.cutSec, 공격 불가)을 반영해 목표 TTK를 지키도록 체력을 역산한다
  const hp = Math.round(playerDpsM(lv, ttkT).dps * (ttkT - cutSec(def)) * bossDpsMul(def) * patternDpsMul(def, ttkT));
  const st = stats(playerAtM(lv));
  const want = bossHitTarget(id, rm.pct) * st.hp + st.def * 0.6;       // 최대 1타 목표 피해
  const maxOld = Math.max(b.dmg, ...b.act);
  const exp = Math.round(expToNext(lv) * BOSS_EXP_MUL[bossKind(id)]); // 보스 = 다음 레벨 필요량 × 배수
  return { id, kind: bossKind(id), lv, ttkT, hp, dmgScale: want / maxOld, exp, recCP: cpAt(lv) };
}

/** 모든 보스·필드 보스에 계산값 적용(멱등) */
export function applyLevelDesign() {
  if (applied) return;
  applied = true;
  for (const id of [...Object.keys(FIELD_BOSS), ...Object.values(LT_OF), ...Object.values(LORD_OF)]) {
    const def = BOSSES[id] || ENEMIES[id], b = snap(def), q = bossQuery(id);
    def.lv = q.lv; def.ttkT = q.ttkT; def.recCP = q.recCP;
    def.hp = q.hp; def.exp = q.exp;
    def.dmg = Math.round(b.dmg * q.dmgScale);
    let k = 0;
    eachStep(def, (m) => { const base = b.act[k++]; if (base) dmgHolder(m.action).dmg = Math.round(base * q.dmgScale); });
  }
  for (const def of Object.values(ENEMIES)) if (!def.mini) snap(def); // 일반 몹은 스폰 시 mobAt(레벨) 쿼리
}
