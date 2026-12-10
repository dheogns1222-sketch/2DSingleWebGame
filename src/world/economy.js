// World 씬 믹스인: economy
import { ITEMS, RECIPE_BY_KEY, recipeKey, healAmount, manaAmount, WORKSHOP_BONUS_P } from '../data.js';
import { rand } from '../sim/rng.js';
import { stats, addItem, removeItem } from '../state.js';
import { sfx } from '../audio.js';
import { SKILLS } from '../data/skills.js';
import { invest, refundAll, skillLv } from '../sim/skillLevels.js';
import { canTierUp, tierUp, TIER_NAME, TIER_COLOR, skillFor } from '../sim/skillTier.js';
import { apply as applyUpgrade, upLv, upName, resetIfGone } from '../sim/upgrade.js';
import { devHeal, devMana, devShield, devBuff } from '../devhook.js';

export const economyMethods = {

  useItem(id, quick = false) {
    const s = this.state;
    if (!id || !s.inv[id]) { if (quick) this.ui.toast('퀵슬롯 물약이 없다 (가방에서 지정)', '#aaa'); return; }
    const it = ITEMS[id];
    if (it.kind === 'equip') return this.equip(id);
    if (it.tier) return this.ui.toast(`${it.name}은 스킬 창(K) 마법 카드의 '승급' 버튼에 쓴다`, it.color);
    if (it.kind !== 'potion') return;
    if (it.forget) return this.confirmForget(id);
    const st = stats(s);
    removeItem(s, id);
    if (it.heal || it.healPct) devHeal(id, s.hp, st.hp, healAmount(it, st.hp)); // 개발 로그: 실제 회복(넘친 양 제외)
    if (it.heal || it.healPct) s.hp = Math.min(st.hp, s.hp + healAmount(it, st.hp));
    if (it.mana || it.manaPct) devMana(id, s.mp, st.mp, manaAmount(it, st.mp));
    if (it.mana || it.manaPct) s.mp = Math.min(st.mp, s.mp + manaAmount(it, st.mp));
    if (it.guardPct) { s.shieldHp = Math.max(s.shieldHp || 0, Math.round(st.hp * it.guardPct)); s.buffs.shield = Math.max(s.buffs.shield || 0, it.guardDur || 3); this.shieldSk = null; }
    if (it.guardPct) devShield(id, s);
    if (it.manaFull) devMana(id, s.mp, st.mp, st.mp);
    if (it.manaFull) s.mp = st.mp;
    if (it.buff) s.buffs[it.buff] = it.dur;
    if (it.buff) devBuff(it.buff, id, it.dur);
    if (it.exp) this.giveExp(it.exp);
    if (this.player) this.fx.spawn('heal', this.player.x, this.player.y + 8, it.buff ? { palette: ['#7d6608', it.color, '#ffffff'] } : {});
    this.ui.toast(`${it.name} 사용`, it.color);
    sfx('pick');
  },
  // 망각의 물약: 확인 후 전체 환급
  confirmForget(id) {
    this.ui.close();
    this.ui.dialog('망각의 물약', [{ text: '모든 마법의 투자를 지우고 포인트를 돌려받는다. 마실까?', choices: [{ label: '마신다', value: 1 }, { label: '그만둔다', value: 0 }] }], (v) => {
      if (!v || !removeItem(this.state, id)) return;
      refundAll(this.state);
      this.ui.toast('마법 포인트를 모두 돌려받았다 (K)', '#b39ddb');
      this.saveNow(true);
    });
  },
  investSkill(id) {
    if (!invest(this.state, id)) return;
    this.ui.toast(`${SKILLS[id].name} Lv.${skillLv(this.state, id)}`, SKILLS[id].color || '#2ad4c0');
    this.saveNow(true);
  },
  /** 스킬 티어 승급(연금): 스킬 결정 1 + 골드 → 티어 +1. 부족하면 차감 없이 사유 안내 */
  tierUpSkill(id) {
    const s = this.state, c = canTierUp(s, id);
    if (!c.ok) return this.ui.toast(c.why.join(' · '), '#f5b7b1');
    const t = tierUp(s, id), sk = skillFor(s, id);
    sfx('level');
    if (this.player) this.fx.spawn('rune', this.player.x, this.player.y + 4, { follow: this.player, palette: ['#0e3b36', TIER_COLOR[t], '#ffffff'] });
    this.ui.banner(`${SKILLS[id].name} 티어 ${TIER_NAME[t]}`, (sk.tierFx || []).join(' · '), 'unlock');
    this.saveNow(true);
  },
  equip(id) {
    const s = this.state;
    const slot = ITEMS[id].slot;
    if (!removeItem(s, id)) return;
    if (s.equip[slot]) addItem(s, s.equip[slot]);
    s.equip[slot] = id;
    const st = stats(s);
    s.hp = Math.min(s.hp, st.hp); s.mp = Math.min(s.mp, st.mp);
    this.ui.toast(`${upName(s, id, ITEMS[id].name)} 장착`, ITEMS[id].color);
  },
  unequip(slot) {
    const s = this.state;
    if (!s.equip[slot]) return;
    addItem(s, s.equip[slot]);
    s.equip[slot] = null;
    const st = stats(s);
    s.hp = Math.min(s.hp, st.hp); s.mp = Math.min(s.mp, st.mp);
  },
  brew(pot) {
    const s = this.state;
    if (pot.length < 2) return;
    const need = {};
    for (const m of pot) need[m] = (need[m] || 0) + 1;
    for (const [m, n] of Object.entries(need)) if ((s.inv[m] || 0) < n) return;
    for (const [m, n] of Object.entries(need)) removeItem(s, m, n);
    // 솥 촉매: 나머지 재료가 물약 조합이면 두 병. 촉매만 빼고 레시피를 찾는다
    const cat = pot.includes('catalyst');
    const base = cat ? pot.filter((m, i) => i !== pot.indexOf('catalyst')) : pot;
    const r0 = base.length >= 2 ? RECIPE_BY_KEY[recipeKey(base)] : null;
    const r = r0 && (!cat || ITEMS[r0.id].kind === 'potion') ? r0 : null;
    if (!r) {
      addItem(s, 'sludge');
      sfx('fail');
      this.ui.toast('펑! ...수상한 찌꺼기가 나왔다.', '#8d8d6a');
      this.ui.dialog('뭉치', ['우웩. 이건 아니야.', '도감(U)의 힌트를 다시 봐. 상인이나 비석도 뭔가 알려 줄 거야.']);
      this.ui.close();
      return;
    }
    const first = !s.brewed[r.id];
    s.brewed[r.id] = true;
    s.recipes[r.id] = r.in.length;
    const potion = ITEMS[r.id].kind === 'potion';
    const extra = (cat ? 1 : 0) + (potion && s.flags.invest_2 && rand() < WORKSHOP_BONUS_P ? 1 : 0);
    addItem(s, r.id, 1 + extra);
    sfx('brew');
    if (this.player) this.fx.spawn('collect', this.player.x, this.player.y - 4, { palette: ['#0e6655', '#2ad4c0', '#ffffff'] });
    this.ui.toast(`${ITEMS[r.id].name}${extra ? ' ×' + (1 + extra) : ''} 연성 성공!${first ? ' (새 조합)' : ''}`, ITEMS[r.id].color, 'loot');
    if (first) this.giveExp(8);
    s.flags.firstBrew = true;
    // 퀘스트 대사가 생기면 솥 창을 닫아 바로 들려준다
    if (this.questEvent({ type: 'brew', target: r.id })) this.ui.close();
    this.saveNow(true);
  },
  buy(id) {
    const s = this.state, p = ITEMS[id].price;
    if (s.gold < p) return;
    s.gold -= p;
    addItem(s, id);
    sfx('pick');
  },
  // 대장간 강화(+1~+5). 부족하면 차감 없이 안내만
  upgradeEquip(id) {
    const s = this.state;
    if (!applyUpgrade(s, id)) return this.ui.toast('골드나 재료가 부족하다', '#f5b7b1');
    const st = stats(s);
    s.hp = Math.min(s.hp, st.hp); s.mp = Math.min(s.mp, st.mp);
    this.ui.banner(`${ITEMS[id].name} +${upLv(s, id)}`, '강화 성공!', 'quest');
    sfx('level');
  },
  sell(id) {
    const s = this.state;
    if (!removeItem(s, id)) return;
    s.gold += Math.max(1, Math.floor(ITEMS[id].price / 2));
    resetIfGone(s, id);
    sfx('pick');
  },
};
