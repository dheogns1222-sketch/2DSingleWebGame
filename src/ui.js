// DOM UI: HUD · 창(가방/프로필/스킬/도감/설정) · 솥 · 상점 · 대화 · 타이틀
import { ENDINGS } from './story/scenes.js';
import { rand } from './sim/rng.js';
import { resolveSkill, skillLv, canInvest, pointsAvailable } from './sim/skillLevels.js';
import { MAPS, ITEMS, RECIPES, SKILLS, SKILL_TYPES, SKILL_SOURCES, SLOT_KEYS, SLOT_LEVELS, ENEMIES, SHOP, BOSSES, expToNext, MAX_LV } from './data.js';
import { stats, maxSlots } from './state.js';
import { dashCoolPct, dashInfo } from './sim/dash.js';
import { fogDecode, fogEncode, fogHas, fogReveal } from './sim/fog.js';
import { isKnown, hintText } from './sim/recipeHints.js';
import { sfx } from './audio.js';
import { cost as upCost, canUpgrade, upLv, upStat, upName, MAX_UP } from './sim/upgrade.js';
import { createToastQueue } from './ui/popupRules.js';
import { BRANCHES, ROLES, TIER_LV } from './data/skillTree.js';
import { nodeState } from './sim/skillTree.js';
import { powerOf, gainPct, tierGainPct } from './sim/skillPower.js';
import { skillFor, tierOf, effTier, tierBadge, canTierUp, tierPreview, TIER_NAME, TIER_REQ, MAX_TIER, OVERFLOW_EXP } from './sim/skillTier.js';
import { typedCount, normLine } from './ui/typewriter.js';

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// 미니맵: 타일 문자 → 종류, 테마별 팔레트, 미탐험색, 마크 색 → 아이콘(extras.mapMarks 색 규약)
const MINI_KIND = { '#': 'wall', x: 'wall', R: 'wall', p: 'wall', h: 'house', U: 'house', '~': 'haz', '=': 'bridge', ',': 'path', '|': 'fence' };
const mp = (floor, path, wall, house, haz, bridge, fence) => ({ floor, path, wall, house, haz, bridge, fence });
const MINI_PAL = {
  town: mp('#5f8f4c', '#c9a66b', '#25382a', '#7a4a34', '#2e86c1', '#a0785a', '#6d4c35'),
  forest: mp('#3f6e3a', '#8a7a4a', '#17301c', '#4a3a2a', '#3a6e8a', '#8a6a4a', '#5a4a30'),
  volcano: mp('#5a3a32', '#8a6050', '#241414', '#4a2a22', '#e0501e', '#7a5a40', '#4a3028'),
  cathedral: mp('#6a6478', '#8e86a0', '#2a2636', '#4a4058', '#4a3a6a', '#7a6a8a', '#554a66'),
  cave: mp('#5a554c', '#7a746a', '#221f1a', '#3a352c', '#2a5a7a', '#7a6a50', '#4a4234'),
  mine: mp('#6a5a44', '#8a7658', '#2a2218', '#4a3a28', '#3a6a8a', '#8a6a44', '#5a4630'),
  church: mp('#6a6478', '#8e86a0', '#2a2636', '#4a4058', '#4a3a6a', '#7a6a8a', '#554a66'),
};
const MINI_FOG = '#0a0c10';
const PIN_COL = '#ffd166', PIN_SUB = '#5ee6d0';
const MINI_GLYPH = { '#ffd166': '★', '#ff3b3b': '☠', '#c39bd3': '◆', '#7f8c8d': '◇', '#f7dc6f': '●', '#f1c40f': '▣', '#5dade2': '⚑', '#2ad4c0': '♨', '#e8a33d': '$', '#9fa8ff': 'Z', '#5ee6d0': '☆' };
const KEYS = SLOT_KEYS;
// I 창 탭 노출 순서: 프로필-가방-스킬-도감-퀘스트-설정. 시스템 메뉴(Esc)는 별도 층(#sys)
const TABS = [['profile', '프로필', 'I'], ['bag', '가방', ''], ['skills', '스킬', 'K'], ['codex', '도감', 'U'], ['quests', '퀘스트', 'J'], ['settings', '설정', '']];

// 아이콘: VARCO 아이콘 텍스처(icon_<id>)를 data URL로 캐시해서 쓴다. 없으면 색 도형으로 대체
const ICONS = {};
const PORTRAITS = {};
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
// 초상화: fn(who, face) → dataURL|null. null이면 이름 이니셜 배지
export function setPortraitSource(fn) { PORTRAITS.fn = fn; }
// 화자 이름·표정 → EMBED 초상 키. 없는 표정은 가까운 표정으로, 없는 화자는 null(이니셜 배지)
const POR_WHO = { '리나': 'lina', '뭉치': 'munchi', '오르반': 'elder', '브론': 'smith', '피오나': 'fiona', '미아': 'mia' };
const POR_FACE = {
  lina: { idle: 'idle', hurt: 'hurt', faint: 'faint', happy: 'happy', sad: 'sad', angry: 'determined', surprised: 'surprised', determined: 'determined', laugh: 'laugh' },
  munchi: { idle: 'idle', hurt: 'worried', happy: 'happy', sad: 'worried', worried: 'worried', angry: 'angry' },
};
export function embedPortrait(who, face = 'idle') {
  const id = POR_WHO[who];
  if (!id) return null;
  const f = POR_FACE[id];
  const key = f ? `por_${id}_${f[face] || 'idle'}` : `por_${id}`;
  const E = (typeof window !== 'undefined' && window.EMBED) || {};
  return E[key] || null;
}
export function setIconSource(fn) { ICONS.fn = fn; }
function iconUrl(key) {
  if (key in ICONS) return ICONS[key];
  return (ICONS[key] = ICONS.fn ? ICONS.fn(key) : '');
}
function icon(id, cls = '') {
  const it = ITEMS[id];
  if (!it) return '';
  const url = iconUrl('icon_' + id);
  if (url) return `<img class="ico-img ${cls}" src="${url}" alt="">`;
  const shape = it.kind === 'potion' || it.kind === 'key' ? 'potion' : it.kind === 'equip' ? 'equip' : 'mat';
  return `<span class="ico ${shape} ${cls}" style="--c:${it.color}"></span>`;
}
function skillIcon(id, cls = '') {
  const sk = SKILLS[id];
  if (!sk) return '';
  const url = iconUrl(sk.icon || 'icon_' + id);
  if (url) return `<img class="sk-img ${cls}" src="${url}" alt="" style="--c:${sk.color}">`;
  return `<span class="sk ${cls}" style="--c:${sk.color}">${esc(sk.name.slice(0, 2))}</span>`;
}
function typeBadge(type) {
  const t = SKILL_TYPES[type];
  return t ? `<em class="stype" style="--c:${t.color}" title="${esc(t.desc)}">${t.name}</em>` : '';
}

export class UI {
  constructor(game) {
    this.g = game; // world 쪽 동작 묶음
    this.mode = null; // null | 'win' | 'cauldron' | 'shop' | 'dialog' | 'title' | 'end'
    this.tab = 'bag';
    this.pot = [];
    this.pickSkill = null;
    this.dlg = null;
    this.hudTick = 0;
    this.bind();
  }

  get state() { return this.g.state; }
  isBlocking() { return this.mode !== null || !!this.sys; }

  bind() {
    $('#win').addEventListener('click', (e) => this.onWinClick(e));
    $('#sys').addEventListener('click', (e) => this.onSysClick(e));
    // 퀘스트 챕터 접기/펼치기 상태 기억(다시 그려도 유지)
    $('#win').addEventListener('toggle', (e) => { const k = e.target.dataset?.chap; if (k) (this.qOpen = this.qOpen || {})[k] = e.target.open; }, true);
    $('#win').addEventListener('scroll', (e) => { if (e.target.classList?.contains('track')) { clearTimeout(this.slT); this.slT = setTimeout(() => this.slidePage(), 120); } }, true);
    $('#dialog').addEventListener('click', (e) => {
      const c = e.target.closest('[data-choice]');
      if (c) return this.choose(+c.dataset.choice);
      this.advance();
    });
    $('#slots').addEventListener('click', (e) => {
      const el = e.target.closest('[data-slot]');
      if (!el) return;
      this.open('skills');
    });
    $('#menu-btns').addEventListener('click', (e) => {
      const b = e.target.closest('[data-open]');
      if (b) { sfx('ui'); if (b.dataset.open === 'map') this.g.openMap(); else if (b.dataset.open === 'sys') this.openSys(); else this.toggle(b.dataset.open); }
    });
    // 페이지 이탈 방지: 브라우저 기본 동작(끌어다 놓기로 파일/이미지 열기, 마우스 뒤로·앞으로 버튼, Backspace 뒤로가기)이
    // 게임 페이지를 바꿔 타이틀(랜딩)로 돌아가는 일을 막는다. 스킬 카드 → 슬롯 드롭만 허용
    document.addEventListener('dragover', (e) => e.preventDefault());
    document.addEventListener('drop', (e) => { if (!e.target.closest?.('[data-assign]')) e.preventDefault(); });
    document.addEventListener('dragstart', (e) => { if (!e.target.closest?.('[data-skill]')) e.preventDefault(); });
    const noNav = (e) => { if (e.button === 3 || e.button === 4) e.preventDefault(); };
    window.addEventListener('mouseup', noNav); window.addEventListener('mousedown', noNav); window.addEventListener('auxclick', noNav);
    window.addEventListener('keydown', (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
      if ((e.key === 'Backspace' && !typing) || (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) || e.key === 'BrowserBack' || e.key === 'BrowserForward') e.preventDefault();
    });
    // 스킬 슬롯 드래그 지정
    $('#win').addEventListener('dragstart', (e) => {
      const el = e.target.closest('[data-skill]');
      if (el) e.dataTransfer.setData('text/plain', el.dataset.skill);
    });
    $('#win').addEventListener('dragover', (e) => { if (e.target.closest('[data-assign]')) e.preventDefault(); });
    $('#win').addEventListener('drop', (e) => {
      const slot = e.target.closest('[data-assign]');
      if (!slot) return;
      e.preventDefault();
      this.g.assignSlot(+slot.dataset.assign, e.dataTransfer.getData('text/plain'));
      this.render();
    });
  }

  // ---------- HUD ----------
  // 리나 HUD 표정: ms가 있으면 그 시간만 덮어쓰고, 없으면 기본(HP≤25% 빈사 / 평상)
  setFace(name, ms = 0) {
    clearTimeout(this.faceT);
    this.faceOver = ms ? name : null;
    if (ms) this.faceT = setTimeout(() => { this.faceOver = null; this.refreshFace(); }, ms);
    this.refreshFace();
  }
  refreshFace() {
    const s = this.state, img = $('#por-img');
    if (!s || !img) return;
    const low = s.hp > 0 && s.hp / stats(s).hp <= 0.25;
    const url = embedPortrait('리나', this.faceOver || (low ? 'faint' : 'idle'));
    if (url && img.getAttribute('src') !== url) img.src = url;
  }
  hud(cool, force = false) {
    const s = this.state;
    if (!s) return;
    this.hudTick++;
    if (!force && this.hudTick % 4) return;
    const st = stats(s);
    $('#hp-fill').style.width = `${(100 * s.hp) / st.hp}%`;
    $('#mp-fill').style.width = `${(100 * s.mp) / st.mp}%`;
    $('#lowhp').classList.toggle('on', s.hp > 0 && s.hp / st.hp <= 0.25);
    $('#hp-txt').textContent = `${Math.ceil(s.hp)} / ${st.hp}`;
    $('#mp-txt').textContent = `${Math.floor(s.mp)} / ${st.mp}`;
    $('#lv').textContent = `Lv.${s.lv}`;
    $('#por-lv').textContent = s.lv;
    this.refreshFace();
    const maxed = s.lv >= MAX_LV; // 만렙: 경험치 바 가득 + MAX
    const expPct = maxed ? 100 : (100 * s.exp) / expToNext(s.lv);
    $('#expbar-fill').style.width = `${expPct}%`;
    $('#expbar-txt').textContent = maxed ? `EXP MAX · 결정 원석까지 ${Math.floor((100 * (s.overExp || 0)) / OVERFLOW_EXP)}%` : `EXP ${s.exp} / ${expToNext(s.lv)} (${expPct.toFixed(1)}%)`;
    $('#gold').textContent = `${s.gold} G`;
    const n = maxSlots(s);
    let html = '';
    for (let i = 0; i < 6; i++) {
      const id = s.slots[i];
      const locked = i >= n;
      const sk = id && skillFor(s, id);                             // 강화 + 티어(마력·재사용이 티어로 바뀔 수 있다)
      const c = id ? cool[id] || 0 : 0;
      const pct = sk ? Math.min(1, c / sk.cd) : 0;
      const lowmp = sk && s.mp < sk.mp;
      const slv = sk ? sk.slv : 0;
      // 강화 단계는 숫자 대신 아이콘 테두리·발광으로(lv1~5), 5단계 = 금테. 단축키가 가장 먼저 읽히게
      const elc = sk ? (sk.color || SKILL_TYPES[sk.type].color) : '';
      // 티어 배지(오른쪽 아래 예약 칸): 연금 청록 육각 칩 + 로마 숫자 — 강화(테두리·발광·모서리 점)와 모양·색이 다르다. 망각으로 잠들면 회색
      const tb = sk ? tierBadge(s, id) : null;
      const tier = tb ? `<i class="tier t${tb.tier}${tb.asleep ? ' asleep' : ''}" style="--tc:${tb.color}">${tb.label}</i>` : '';
      html += `<div class="slot ${locked ? 'locked' : ''} ${lowmp ? 'lowmp' : ''} ${sk ? 'lv' + Math.min(5, slv) : ''} ${sk && slv >= sk.maxLv ? 'gold' : ''}" style="${sk ? '--el:' + elc : ''}" data-slot="${i}" title="${sk ? esc(sk.name + ' — ' + sk.desc + ' (강화 ' + slv + '/' + sk.maxLv + (tb ? ' · 티어 ' + tb.label + (tb.asleep ? ' 잠듦' : '') : '') + ')') : ''}">
        ${sk ? skillIcon(id) : locked ? `<span class="lock">Lv${SLOT_LEVELS[i]}</span>` : ''}${sk ? `<i class="tdot" style="--c:${SKILL_TYPES[sk.type].color}"></i>` : ''}${tier}
        ${pct > 0 ? `<span class="cd" style="--p:${pct}"></span>` : ''}
        <b class="key">${KEYS[i]}</b></div>`;
    }
    // 미사용 마법 포인트가 있으면 스킬(K) 버튼에 점
    document.querySelector('[data-open="skills"]')?.classList.toggle('dot', pointsAvailable(s) > 0 || s.skills.some((k) => canTierUp(s, k).ok)); // 티어 승급 가능도 점
    const rc = cool.recall || 0;
    html += `<div class="slot recall" title="마을 귀환 (B)">${skillIcon('recall')}${rc > 0 ? `<span class="cd" style="--p:${Math.min(1, rc / resolveSkill('recall').cd)}"></span>` : ''}<b class="key">B</b></div>`;
    const q = s.quick;
    const qn = q ? s.inv[q] || 0 : 0;
    html += `<div class="slot quick ${qn ? '' : 'empty'}" title="퀵 물약 (Del)">${q ? icon(q) : ''}<i class="cnt">${qn || ''}</i><b class="key">Del</b></div>`;
    const ds = this.g?.dashState || { left: 1, cd: 0 };
    const dc = dashCoolPct(ds), dleft = ds.left, dmax = dashInfo(s.equip).max;
    html += `<div class="slot dash" title="연금 순간이동 (Shift)"><span class="dico">»</span>${dmax > 1 ? `<i class="cnt">${dleft}</i>` : ''}${dc > 0 ? `<span class="cd" style="--p:${dc}"></span>` : ''}<b class="key">Shift</b></div>`;
    $('#slots').innerHTML = html;
    const bf = [];
    if (s.buffs.rage > 0) bf.push(`<span class="buff" style="--c:#ff8c00">분노 ${Math.ceil(s.buffs.rage)}s</span>`);
    for (const [k, n, c] of [['shield', `방패 ${s.shieldHp || 0}`, '#5dade2'], ['sprint', '질주', '#d5dbdb'], ['bless', '축복', '#f9e79f']]) if (s.buffs[k] > 0) bf.push(`<span class="buff" style="--c:${c}">${n} ${Math.ceil(s.buffs[k])}s</span>`);
    if (s.buffs.light > 0) bf.push(`<span class="buff" style="--c:#fff3a0">빛 ${Math.ceil(s.buffs.light)}s</span>`);
    $('#buffs').innerHTML = bf.join('');
    document.body.classList.toggle('nohints', !this.g.settings.keyHints);
  }

  // sub: 문자열이면 첫 방문 큰 카드(부제 포함), null이면 재방문 작은 카드, undefined면 기본
  setArea(name, objective, sub) {
    $('#area').textContent = name;
    this.setObjective(objective || '');
    const el = $('#area-banner');
    el.textContent = name;
    if (sub) { const i = document.createElement('small'); i.textContent = `— ${sub}`; el.append(i); }
    el.classList.remove('show', 'first', 'small');
    void el.offsetWidth;
    el.classList.add('show', ...(sub !== undefined ? [sub === null ? 'small' : 'first'] : []));
  }
  // 화면 가장자리 색조(비네트). 빈 값이면 해제
  setVignette(color) {
    const el = $('#vignette');
    el.style.background = color ? `radial-gradient(ellipse at center, transparent 55%, ${color} 100%)` : '';
  }
  // 기존 호출부 호환: 제목만 있는 추적기. 빈 값이면 비움
  setObjective(text) {
    if (!text) return this.setTracker(null);
    this.setTracker({ title: text });
  }
  // HUD 추적기: 제목 1줄 + 단계 1줄 + 진행도. null이면 자유 탐험 문구
  setTracker(t) {
    const el = $('#objective');
    if (!t) t = { title: '자유 탐험', text: '마을 사람들과 이야기해 보세요' };
    el.classList.toggle('hidden', !!t.hidden);
    el.innerHTML = `<b class="tr-title">${esc(t.title || '')}</b>${t.text ? `<span class="tr-text">${esc(t.text)}</span>` : ''}${t.progress ? `<em class="tr-prog">${esc(t.progress)}</em>` : ''}`;
  }

  // 배너: 화면 중앙 상단 2.4초, 큐잉. 대화·시네마틱 중엔 대기하고 끝난 뒤 이어서 표시(토스트 pauseWhile과 같은 발상)
  banner(title, sub = '', kind = 'quest') {
    (this.bannerQ ||= []).push({ title, sub, kind });
    this.pumpBanner();
  }
  pumpBanner() {
    if (this.bannerBusy || !this.bannerQ?.length) return;
    if (this.mode === 'dialog' || this.mode === 'cine') return; // 모드가 끝날 때 다시 호출됨
    const b = this.bannerQ.shift();
    const el = $('#banner');
    const mark = { quest: '!', clue: '?', recipe: '+', unlock: '*' }[b.kind] || '!';
    el.className = `b-${b.kind}`;
    el.innerHTML = `<i>${mark}</i><div><b>${esc(b.title)}</b>${b.sub ? `<small>${esc(b.sub)}</small>` : ''}</div>`;
    void el.offsetWidth;
    el.classList.add('show');
    this.bannerBusy = true;
    setTimeout(() => { el.classList.remove('show'); this.bannerBusy = false; setTimeout(() => this.pumpBanner(), 250); }, 2400);
  }

  prompt(text) {
    const el = $('#prompt');
    if (!text) { el.classList.remove('show'); return; }
    el.innerHTML = `<b>Space</b> ${esc(text)}`;
    el.classList.add('show');
  }

  bossBar(name, ratio) {
    const el = $('#bossbar');
    if (ratio == null) { el.classList.remove('show'); return; }
    el.classList.add('show');
    $('#boss-name').textContent = name;
    $('#boss-fill').style.width = `${Math.max(0, ratio) * 100}%`;
  }

  // 토스트: 규칙은 popupRules(큐), 여기서는 rAF로 tick하며 id별 DOM 요소를 유지
  toast(text, color = '#e8f6f3', channel = 'system') {
    if (!this.toastQ) {
      this.toastQ = createToastQueue({ max: 4, ttl: 2.6 });
      this.toastEls = new Map();
      let last = performance.now();
      const loop = (t) => {
        const dt = Math.min(0.1, (t - last) / 1000); last = t;
        this.toastQ.pauseWhile(this.mode === 'dialog'); // 대화 중 숨김·정지
        const list = this.toastQ.tick(dt);
        // 토스트당 DOM 1개 유지: 신규만 추가, 병합 시 텍스트만 갱신, 만료는 퇴장 후 제거
        const box = $('#toasts'), els = this.toastEls;
        const live = new Set(list.map((x) => x.id));
        for (const x of list) {
          let el = els.get(x.id);
          if (!el) {
            el = document.createElement('div');
            el.className = 'toast';
            el.style.setProperty('--c', x.color);
            els.set(x.id, el);
            box.appendChild(el);
          }
          if (el.textContent !== x.label) el.textContent = x.label;
        }
        for (const [id, el] of els) {
          if (live.has(id)) continue;
          els.delete(id);
          el.classList.add('out');
          setTimeout(() => el.remove(), 250);
        }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }
    this.toastQ.push(text, channel, color);
  }

  // ---------- 대화 ----------
  // lines 원소: 문자열 | { who?, text, face?, choices?: [{label, value}] }. 선택지가 있으면 onDone(value)
  dialog(speaker, lines, onDone) {
    if (this.dlg) clearInterval(this.dlg.timer); // 열린 대화를 덮어쓸 때 이전 타자기 중단
    this.dlg = { speaker, lines: lines.map(normLine), onDone };
    this.mode = 'dialog';
    $('#dialog').classList.add('show');
    this.showLine();
  }
  showLine() {
    const d = this.dlg, ln = d.lines[0], who = ln.who || d.speaker;
    $('#dlg-name').textContent = who;
    // 초상화: 소스가 있으면 이미지, 없으면 이니셜 배지
    const url = PORTRAITS.fn ? PORTRAITS.fn(who, ln.face || 'idle') : null;
    $('#dlg-face').innerHTML = url ? `<img src="${url}" alt="">` : `<span>${esc([...who][0] || '?')}</span>`;
    $('#dialog').dataset.face = ln.face || 'idle';
    $('#dlg-choices').innerHTML = '';
    $('#dlg-hint').style.visibility = 'visible';
    const tx = $('#dlg-text');
    clearInterval(d.timer);
    if (reduced()) { tx.textContent = ln.text; return this.lineDone(); }
    const chars = [...ln.text], t0 = performance.now();
    tx.textContent = '';
    d.typing = true;
    d.timer = setInterval(() => {
      const n = typedCount(chars.length, (performance.now() - t0) / 1000);
      tx.textContent = chars.slice(0, n).join('');
      if (n >= chars.length) { clearInterval(d.timer); this.lineDone(); }
    }, 33);
  }
  // 한 줄 출력 완료: 선택지 표시
  lineDone() {
    const d = this.dlg, ln = d.lines[0];
    d.typing = false;
    if (!ln.choices?.length) return;
    $('#dlg-hint').style.visibility = 'hidden';
    $('#dlg-choices').innerHTML = ln.choices.map((c, i) => `<button data-choice="${i}"><kbd>${i + 1}</kbd> ${esc(c.label)}</button>`).join('');
  }
  choose(i) {
    const d = this.dlg, c = d?.lines[0]?.choices?.[i];
    if (!c || d.typing) return;
    sfx('ui');
    this.endDialog(c.value);
  }
  endDialog(val) {
    clearInterval(this.dlg.timer);
    $('#dialog').classList.remove('show');
    const cb = this.dlg.onDone;
    this.dlg = null;
    this.mode = null;
    if (cb) cb(val);
    this.pumpBanner(); // 대화 중 밀린 배너 표시
  }
  // Space/클릭: 타자 중이면 즉시 완성, 아니면 다음 줄. 선택지 줄은 선택으로만 진행
  advance() {
    if (this.mode !== 'dialog') return;
    const d = this.dlg;
    if (d.typing) {
      clearInterval(d.timer);
      $('#dlg-text').textContent = d.lines[0].text;
      return this.lineDone();
    }
    if (d.lines[0].choices?.length) return;
    sfx('ui');
    d.lines.shift();
    if (d.lines.length) return this.showLine();
    this.endDialog();
  }
  // 숫자키로 선택지 고르기 (World.onKey에서 호출)
  dialogKey(k) {
    if (/^[1-9]$/.test(k)) this.choose(+k - 1);
  }

  // ---------- 창 ----------
  toggle(tab) {
    if (this.mode === 'win' && this.tab === tab) return this.close();
    this.open(tab);
  }
  // 창 단일화: 대화/타이틀/엔딩 중엔 무시, 다른 창이 열려 있으면 먼저 닫는다
  guardOpen() {
    if (this.mode === 'dialog' || this.mode === 'title' || this.mode === 'end') return false;
    if (this.mode === 'win' || this.mode === 'cauldron' || this.mode === 'shop') this.close();
    return true;
  }
  open(tab) {
    if (!this.guardOpen()) return;
    this.tab = tab;
    this.mode = 'win';
    this.pickSkill = null;
    $('#win').classList.add('show');
    this.render();
  }
  /** 솥 칸 수: 기본 3, 공방 지붕 수리(invest_2) 뒤 4 */
  potCap() { return this.state && this.state.flags && this.state.flags.invest_2 ? 4 : 3; }
  openCauldron() { if (!this.guardOpen()) return; this.mode = 'cauldron'; this.pot = []; $('#win').classList.add('show'); this.render(); }
  openShop(list = SHOP, title = '피오나의 물약 가게', forge = false) { if (!this.guardOpen()) return; this.mode = 'shop'; this.shopTab = 'buy'; this.forge = forge && (this.state.story?.stage || 0) >= 2; // 강화 탭은 대장간 + stage≥2(보스2 처치 후)
    this.shopList = list; this.shopTitle = title; $('#win').classList.add('show'); this.render(); }
  close() {
    this.lastView = null; // 창을 닫았다 다시 열면 첫 페이지부터
    if (this.mode === 'cauldron' && this.pot.length) this.pot = [];
    $('#win').classList.remove('show');
    if (this.mode === 'win' || this.mode === 'cauldron' || this.mode === 'shop') this.mode = null;
    this.g.onUiClosed && this.g.onUiClosed();
  }

  render() {
    const s = this.state;
    let head = '', body = '';
    if (this.mode === 'win') {
      head = `<nav class="tabs">${TABS.map(([k, n, key]) => `<button class="${k === this.tab ? 'on' : ''}" data-tab="${k}">${n}<small>${key}</small></button>`).join('')}</nav>`;
      body = this['tab_' + this.tab]();
    } else if (this.mode === 'cauldron') {
      head = '<h2>연금술 솥 · 뭉치</h2>';
      body = this.cauldronView();
    } else if (this.mode === 'shop') {
      head = `<h2>${esc(this.shopTitle || '상점')}</h2><nav class="tabs"><button class="${this.shopTab === 'buy' ? 'on' : ''}" data-shoptab="buy">사기</button><button class="${this.shopTab === 'sell' ? 'on' : ''}" data-shoptab="sell">팔기</button>${this.forge ? `<button class="${this.shopTab === 'up' ? 'on' : ''}" data-shoptab="up">강화</button>` : ''}</nav>`;
      body = this.shopView();
    }
    // 다시 그려도 보던 위치 유지: 같은 화면(모드·탭·하위 탭)이면 슬라이드 페이지·세로 스크롤을 복원
    // (스킬 2페이지에서 투자 → 1페이지로 돌아가던 문제)
    const view = [this.mode, this.tab, this.cTab, this.qTab, this.shopTab, this.sTab].join('|');
    const keep = view === this.lastView ? { tracks: [...document.querySelectorAll('#win .track')].map((t) => t.scrollLeft), top: document.querySelector('#win .body')?.scrollTop || 0 } : null;
    this.lastView = view;
    $('#win').innerHTML = `<div class="panel"><header>${head}<button class="x" data-close>✕</button></header><div class="body">${body}</div><footer>골드 <b>${s.gold} G</b></footer></div>`;
    if (keep) {
      document.querySelectorAll('#win .track').forEach((t, i) => { t.style.scrollBehavior = 'auto'; t.scrollLeft = keep.tracks[i] || 0; t.style.scrollBehavior = ''; });
      const bd = document.querySelector('#win .body'); if (bd) bd.scrollTop = keep.top;
    }
    this.slidePage();
  }

  tab_bag() {
    const s = this.state;
    const ids = Object.keys(s.inv).filter((k) => s.inv[k] > 0);
    if (!ids.length) return '<p class="empty">가방이 비었다.</p>';
    const order = { potion: 0, key: 1, equip: 2, mat: 3 };
    ids.sort((a, b) => order[ITEMS[a].kind] - order[ITEMS[b].kind]);
    return this.slider(ids
      .map((id) => {
        const it = ITEMS[id];
        const act = it.kind === 'potion' ? '사용' : it.kind === 'equip' ? '장착' : '';
        const quick = it.kind === 'potion' ? `<button class="mini" data-quick="${id}">${s.quick === id ? '퀵(Del) 지정됨' : '퀵(Del) 지정'}</button>` : '';
        return `<div class="card" title="${esc(it.desc)}">${icon(id)}<div><b>${esc(upName(s, id, it.name))}</b> <i>×${s.inv[id]}</i><p>${esc(it.desc)}</p>
          ${act ? `<button class="mini" data-use="${id}">${act}</button>` : ''}${quick}</div></div>`;
      })
      , 3);
  }

  tab_profile() {
    const s = this.state;
    const st = stats(s);
    const eq = (slot, label) => {
      const id = s.equip[slot];
      return `<div class="eq">${id ? icon(id) : '<span class="ico none"></span>'}<div><small>${label}</small><b>${id ? esc(upName(s, id, ITEMS[id].name)) : '없음'}</b>${id ? `<p>${esc(ITEMS[id].desc)}</p><button class="mini" data-unequip="${slot}">해제</button>` : ''}</div></div>`;
    };
    const maxed = s.lv >= MAX_LV, need = expToNext(s.lv);
    const h = Math.floor(s.playTime / 3600), m = Math.floor((s.playTime % 3600) / 60);
    return `<div class="profile">
      <div class="who"><div class="portrait big">${embedPortrait('리나') ? `<img src="${embedPortrait('리나')}" alt="">` : ''}</div><div><h3>리나 <small>견습 연금술사</small></h3>
        <p>Lv.${s.lv} · 경험치 ${maxed ? 'MAX' : `${s.exp} / ${need}`}</p><div class="bar exp"><span style="width:${maxed ? 100 : (100 * s.exp) / need}%"></span></div>
        <p class="dim">플레이 ${h}시간 ${m}분 · 정화한 군주 ${['boss1', 'boss2', 'boss3'].filter((b) => s.flags[b]).length}/3</p></div></div>
      <div class="stats">
        <div><small>전투력</small><b>${this.g.combatPower?.() || 0}</b></div>
        <div><small>체력</small><b>${Math.ceil(s.hp)} / ${st.hp}</b></div>
        <div><small>마력</small><b>${Math.floor(s.mp)} / ${st.mp}</b></div>
        <div><small>공격</small><b>${st.atk}</b></div>
        <div><small>방어</small><b>${st.def}</b></div>
        <div><small>이동</small><b>${st.spd}</b></div>
        <div><small>스킬 슬롯</small><b>${maxSlots(s)}</b></div>
      </div>
      <div class="equips">${eq('staff', '지팡이')}${eq('robe', '로브')}${eq('charm', '장신구')}${eq('boots', '장화')}</div></div>`;
  }

  tab_skills() {
    const s = this.state;
    const n = maxSlots(s);
    const slots = [0, 1, 2, 3, 4, 5]
      .map((i) => {
        const id = s.slots[i];
        const locked = i >= n;
        return `<div class="aslot ${locked ? 'locked' : ''} ${this.pickSkill ? 'ready' : ''}" data-assign="${locked ? '' : i}">
          <b class="k">${KEYS[i]}</b>${locked ? `<small>Lv${SLOT_LEVELS[i]} 해금</small>` : id ? `${skillIcon(id, 'sm')}<span>${esc(SKILLS[id]?.name || '')}</span>` : '<small>비어 있음</small>'}</div>`;
      })
      .join('');
    const roleLeg = Object.entries(ROLES).map(([k, r]) => `<span class="role" style="--c:${r.color}">${r.name}</span>`).join('');
    const t = this.sTab || 'fire', B = BRANCHES[t];
    const nav = Object.entries(BRANCHES).map(([k, b]) => {
      const own = b.nodes.filter((n) => s.skills.includes(n.id)).length;
      return `<button class="${k === t ? 'on' : ''} ${b.kind}" data-stab="${k}" style="--c:${b.color}">${b.name}<small>${own}/${b.nodes.length}</small></button>`;
    }).join('');
    const node = (n) => this.skillNode(n, B);
    let body;
    if (B.kind === 'element') {
      // 5단계 × [A | root | B] 격자. 같은 갈래는 세로 연결선
      const rows = [1, 2, 3, 4, 5].map((tier) => {
        const at = (path) => B.nodes.find((n) => n.tier === tier && n.path === path);
        const cell = (path) => (at(path) ? node(at(path)) : '<div class="tnode empty"></div>');
        return `<div class="trow"><div class="tlv">${tier}단계<small>Lv.${TIER_LV[tier - 1]}</small></div>${cell('A')}${cell('root')}${cell('B')}</div>`;
      }).join('');
      body = `<div class="tpaths"><span></span><b>A · ${esc(B.paths.A)}</b><b>기초</b><b>B · ${esc(B.paths.B)}</b></div><div class="ttree">${rows}</div>`;
    } else {
      body = `<p class="dim">✦ ${esc(B.hint)} — 조건을 채우면 자동으로 열린다(포인트 불필요)</p><div class="tspecial">${B.nodes.map(node).join('')}</div>`;
    }
    return `<p class="mpoints">남은 마법 포인트 <b>${pointsAvailable(s)}</b> <small class="dim">· 노드 해금 1P · 투자 1P(최대 Lv5 = 각성) · 카드를 누르고 위 슬롯을 눌러 지정</small></p><div class="aslots">${slots}</div>
      <nav class="ctabs stabs">${nav}</nav><div class="legend">${roleLeg}</div>${body}`;
  }

  /** 트리 노드 카드: 보유(투자·위력 지수·다음 단계 상승률) / 해금 가능 / 잠김(사유) */
  skillNode(n, B) {
    const s = this.state, id = n.id, st = nodeState(s, id), base = SKILLS[id];
    const role = ROLES[n.role];
    const head = (sk) => `<div class="shead"><b>${esc(sk.name)}</b><span class="role" style="--c:${role.color}">${role.name}</span>${typeBadge(sk.type)}</div>`;
    if (st.state !== 'owned') {
      const open = st.state === 'open';
      return `<div class="tnode ${open ? 'open' : 'locked'}" style="--bc:${B.color}" title="${esc(base.desc)}"><div class="sicon">${skillIcon(id)}</div><div class="sbody">${head(base)}
        ${open ? `<button class="mini unlock" data-unlock="${id}" ${pointsAvailable(s) >= 1 ? '' : 'disabled'}>해금 (1P)</button>` : `<p class="why">🔒 ${esc(st.why.replace(/^선행: (\w+)/, (m, p) => '선행: ' + (SKILLS[p]?.name || p)))}</p>`}</div></div>`;
    }
    const sk = skillFor(s, id), L = sk.slv, M = sk.maxLv, T = effTier(s, id);
    const pw = powerOf(id, L, T), nextG = L < M ? gainPct(id, L, T) : null;
    const pips = [...Array(M)].map((_, i) => `<i class="${i < L ? 'on' : ''} ${i === 4 ? 'aw' : ''}"></i>`).join('');
    const stat = [['마력', sk.mp], ['재사용', sk.cd + '초'], sk.mult ? ['위력', '×' + sk.mult] : null, sk.radius ? ['범위', sk.radius] : null, sk.dur ? ['지속', sk.dur + '초'] : null]
      .filter(Boolean).map(([k, v]) => `<span><small>${k}</small>${v}</span>`).join('');
    const next = L < M ? `<p class="snext"><small>다음 Lv.${L + 1}${L + 1 === M ? ' 각성' : ''}</small> ${esc(resolveSkill(id, L + 1).note || '')} <b class="gain">위력 +${nextG}%</b></p>` : '<p class="snext awake"><small>각성 완료</small> 계열 각성 효과가 시전 때 함께 나타난다</p>';
    return `<div class="tnode owned ${L >= M ? 'gold' : ''} ${this.pickSkill === id ? 'picked' : ''}" style="--bc:${B.color}" draggable="true" data-skill="${id}" title="${esc(sk.desc)}">
      <div class="sicon">${skillIcon(id)}</div><div class="sbody">${head(sk)}<div class="pips2">${pips}<em>위력 지수 ${pw.total.toFixed(1)}</em></div>
      ${this.pickSkill === id ? `<p>${esc(sk.note || sk.desc)}</p><div class="sstat">${stat}</div>` : ''}${next}${this.tierRow(id, L)}
      ${sk.type === 'passive' ? '<small class="dim">패시브 — 슬롯 없이 항상 켜짐</small> ' : ''}<button class="mini invest" data-invest="${id}" ${canInvest(s, id) ? '' : 'disabled'}>${L >= M ? '최대' : '투자 (1P)'}</button></div></div>`;
  }

  /** 스킬 카드 티어 줄(연금 승급): 현재 티어·효과 / 다음 티어 조건·효과·승급 버튼. 강화(pips·금테)와 다른 청록 줄 */
  tierRow(id, L) {
    const s = this.state, t = tierOf(s, id), e = effTier(s, id);
    const cur = t ? `<b class="tchip t${t}${e < t ? ' asleep' : ''}">${TIER_NAME[t]}</b> ${esc(tierPreview(id, e, L).join(' · ') || '')}${e < t ? ` <small class="why">잠듦: 강화 Lv.${TIER_REQ[t].slv}부터 깨어남</small>` : ''}` : '<small>티어 없음</small>';
    if (t >= MAX_TIER) return `<p class="stier">${cur} <small class="dim">최대 티어</small></p>`;
    const c = canTierUp(s, id), q = c.req;
    if (!q) return '';
    const it = ITEMS[q.item];
    const need = [[`강화 Lv.${q.slv}${q.slv >= 5 ? '(각성)' : ''}`, L >= q.slv], [`캐릭터 Lv.${q.lv}`, s.lv >= q.lv], [`${it.name} 1 (보유 ${s.inv[q.item] || 0})`, (s.inv[q.item] || 0) > 0], [`${q.gold} G`, s.gold >= q.gold]]
      .map(([k, ok]) => `<span class="${ok ? 'ok' : 'no'}">${esc(k)}</span>`).join('');
    return `<p class="stier">${cur}</p><p class="stier next"><small>다음 티어 ${TIER_NAME[c.next]}</small> ${esc(tierPreview(id, c.next, L).join(' · '))} <b class="gain">위력 지수 +${tierGainPct(id, L, t)}%</b></p>
      <p class="stier req">${need} <button class="mini tierup" data-tierup="${id}" ${c.ok ? '' : 'disabled'}>승급</button></p>`;
  }

  /** 도감 라이브러리: 하위 탭(조합·재료·몬스터·보스·단서)마다 카드 슬라이드 뷰어 */
  tab_codex() {
    const s = this.state, t = this.cTab || 'recipe';
    const card = (cls, ico, title, tag, desc) => `<div class="card ${cls}">${ico}<div><b>${title}</b> ${tag || ''}<p>${desc}</p></div></div>`;
    const unknown = (desc = '아직 모른다.') => card('unknown', '<span class="ico q">?</span>', '???', '', desc);
    // 조합
    const rec = RECIPES.map((r) => {
      const lv = s.recipes[r.id] || 0, it = ITEMS[r.id];
      const done = !!s.brewed[r.id], open = lv >= r.in.length;
      if (!lv && !done) return unknown('아직 모르는 조합.');
      const shown = open || done ? r.in.length : lv;
      const parts = r.in.map((m, i) => (i < shown ? `${icon(m, 'sm')}${esc(ITEMS[m].name)}` : '<span class="q">?</span>')).join(' + ');
      return card(done ? 'done' : 'hint', icon(r.id), esc(it.name), done ? '<em>제작함</em>' : open ? '<em class="h">해금</em>' : '<em class="h">힌트</em>', parts);
    });
    // 재료: 가진 적 있거나 조합식에서 드러난 것만
    const revealed = new Set();
    for (const r of RECIPES) { const lv = s.brewed[r.id] ? r.in.length : s.recipes[r.id] || 0; r.in.slice(0, lv).forEach((m) => revealed.add(m)); }
    const mats = Object.entries(ITEMS).filter(([, it]) => it.kind === 'mat').map(([id, it]) =>
      revealed.has(id) || s.inv[id] > 0 ? card('', icon(id), esc(it.name), s.inv[id] ? `<i>×${s.inv[id]}</i>` : '', esc(it.desc || '')) : unknown());
    // 몬스터
    const mobs = Object.entries(ENEMIES).map(([id, e]) => s.seen[id]
      ? card('', icon(e.drop?.[0] || id), esc(e.name), e.mini ? '<em class="h">필드 보스</em>' : '', `떨굼: ${(e.drop || []).filter((d) => typeof d === 'string').map((d) => esc(ITEMS[d]?.name || d)).join(', ')}`)
      : unknown('아직 만나지 못했다.'));
    // 보스
    const bosses = Object.entries(BOSSES).map(([id, b]) => s.flags[id]
      ? card('done', '', esc(b.name), '<em>토벌</em>', esc(b.sub || ''))
      : s.flags['intro_' + id] ? card('hint', '', esc(b.name), '<em class="h">조우</em>', esc(b.sub || '')) : unknown('아직 마주치지 않았다.'));
    // 단서
    const clues = (this.questFn?.()?.clues || []).map((c) => card('', '', esc(c.title), '', esc(c.text)));
    const L = { recipe: ['조합', rec], mat: ['재료', mats], mob: ['몬스터', mobs], boss: ['보스', bosses], clue: ['단서', clues] };
    const cnt = (k) => (k === 'recipe' ? RECIPES.filter((r) => s.brewed[r.id]).length : L[k][1].filter((h) => !h.includes('unknown')).length) + '/' + L[k][1].length;
    const nav = Object.entries(L).map(([k, [n]]) => `<button class="${k === t ? 'on' : ''}" data-ctab="${k}">${n}<small>${cnt(k)}</small></button>`).join('');
    const list = L[t][1];
    return `<nav class="ctabs">${nav}</nav>${list.length ? this.slider(list, 3) : '<p class="empty">아직 기록이 없다.</p>'}<p class="dim">쪽지·비석·상인·퍼즐·마법서에서 힌트를 얻을 수 있다.</p>`;
  }

  /** 카드 배열 → 좌우 슬라이드(rows줄 × 2열 = 한 페이지) */
  slider(cards, rows = 3) {
    return `<div class="slider" style="--rows:${rows}"><button class="sl" data-slide="-1" aria-label="이전">◀</button><div class="track">${cards.join('')}</div><button class="sl" data-slide="1" aria-label="다음">▶</button></div><p class="slidepage"></p>`;
  }
  /** 슬라이드 한 페이지 이동(dir -1/1). 창의 첫 슬라이더 대상 */
  slide(dir, from) {
    const tr = (from?.closest('.slider') || document.querySelector('#win .slider'))?.querySelector('.track');
    if (!tr) return;
    tr.scrollBy({ left: dir * tr.clientWidth, behavior: 'smooth' });
    setTimeout(() => this.slidePage(), 320);
  }
  slidePage() {
    for (const sl of document.querySelectorAll('#win .slider')) {
      const tr = sl.querySelector('.track'), pg = sl.nextElementSibling;
      const n = Math.max(1, Math.round(tr.scrollWidth / tr.clientWidth)), i = Math.round(tr.scrollLeft / tr.clientWidth) + 1;
      if (pg?.classList.contains('slidepage')) pg.textContent = n > 1 ? `${Math.min(i, n)} / ${n}` : '';
      sl.querySelector('[data-slide="-1"]').disabled = i <= 1;
      sl.querySelector('[data-slide="1"]').disabled = i >= n;
    }
  }

  // 퀘스트 데이터 공급자: () => { main:[{id,title,desc,recLv,steps:[{text,done,current,hidden}],done}], sub:[...], clues:[{title,text}] }
  setQuestSource(fn) { this.questFn = fn; }
  /** 퀘스트: 챕터(프롤로그·1~4장)로 묶고, 모두 끝난 챕터는 접어 둔다(눌러서 펼치기). 펼침 상태는 qOpen에 기억 */
  tab_quests() {
    const q = (this.questFn && this.questFn()) || { main: [], sub: [], clues: [] };
    const t = this.qTab || 'main';
    const nav = [['main', '메인'], ['sub', '서브'], ['clues', '단서']].map(([k, n]) => `<button class="${k === t ? 'on' : ''}" data-qtab="${k}">${n}<small>${(q[k] || []).length}</small></button>`).join('');
    const list = q[t] || [];
    const one = (x) => `<div class="card quest ${x.done ? 'done' : ''}"><div><b>${esc(x.title)}</b>${x.recLv ? ` <em class="h">권장 Lv.${x.recLv}</em>` : ''}${x.done ? ' <em>완료</em>' : ''}<p>${esc(x.desc || '')}</p>
      <ul class="qsteps">${(x.steps || []).map((p) => `<li class="${p.done ? 'ok' : p.current ? 'cur' : ''}"><i>${p.done ? '✔' : p.current ? '▶' : '·'}</i>${p.hidden ? '???' : esc(p.text)}</li>`).join('')}</ul></div></div>`;
    let body;
    if (!list.length) body = '<p class="empty">진행 중인 퀘스트가 없어요</p>';
    else if (t === 'clues') body = list.map((c) => `<div class="card"><div><b>${esc(c.title)}</b><p>${esc(c.text)}</p></div></div>`).join('');
    else {
      this.qOpen = this.qOpen || {};
      const chaps = [];
      for (const x of list) { const c = chaps.find((k) => k.ch === x.ch); if (c) c.items.push(x); else chaps.push({ ch: x.ch, name: x.chName, items: [x] }); }
      chaps.sort((a, b) => a.ch - b.ch);
      body = chaps.map((c) => {
        const clear = c.items.every((x) => x.done), key = t + c.ch;
        const open = key in this.qOpen ? this.qOpen[key] : !clear;
        return `<details class="chap ${clear ? 'clear' : ''}" data-chap="${key}" ${open ? 'open' : ''}><summary>${esc(c.name)}<em>${clear ? '클리어 ✔' : `${c.items.filter((x) => x.done).length}/${c.items.length}`}</em></summary><div class="qbody">${c.items.map(one).join('')}</div></details>`;
      }).join('');
    }
    return `<nav class="tabs qtabs">${nav}</nav><div class="qlist">${body}</div>`;
  }

  // ---------- 시스템 메뉴(Esc) — I 창과 다른 층(#sys) ----------
  openSys(view = 'menu') {
    if (this.mode === 'dialog' || this.mode === 'title' || this.mode === 'end' || this.mode === 'cine') return;
    this.sys = view;
    $('#sys').classList.add('show');
    this.renderSys();
  }
  closeSys() {
    this.sys = null;
    $('#sys').classList.remove('show');
    if (!this.mode) this.g.onUiClosed && this.g.onUiClosed();
  }
  /** 슬롯 목록 HTML. act: 'save' | 'load' | 'new'(타이틀) */
  slotListHtml(act) {
    const cur = this.g.currentSlot?.();
    return `<div class="slotlist">${this.g.slotRows().map(({ n, label, sub }) => {
      const off = !label && act === 'load';
      return `<button class="slotrow ${label ? '' : 'empty'} ${n === cur && act !== 'new' ? 'cur' : ''}" data-slot${act}="${n}" ${off ? 'disabled' : ''}>
        <span class="no">${n}</span><span class="inf">${label ? esc(label) : '빈 슬롯'}<small>${label ? esc(sub) : act === 'load' ? '' : '여기에 새로 저장'}</small></span></button>`;
    }).join('')}</div>`;
  }
  renderSys() {
    let h;
    if (this.sys === 'save' || this.sys === 'load') {
      h = `<h3>${this.sys === 'save' ? '저장할 슬롯' : '불러올 슬롯'}<button class="mini" data-sys="menu">← 뒤로</button></h3>${this.slotListHtml(this.sys)}`;
    } else {
      h = `<h3>메뉴 <small class="dim">슬롯 ${this.g.currentSlot?.() || 1}</small></h3><div class="sysmenu">
      <button data-sys="resume">계속하기 <small>Esc</small></button>
      <button data-sys="save">저장하기 <small>슬롯 선택</small></button>
      <button data-sys="load" ${this.g.slotRows().some((r) => r.label) ? '' : 'disabled'}>불러오기 <small>슬롯 선택</small></button>
      <button data-sys="settings">설정</button>
      <button data-sys="title">타이틀로 나가기</button>
      <button data-sys="quit" class="danger">게임 종료</button>
      <p class="dim">자동 저장(지역 이동·연성·보스 처치·침대)은 지금 슬롯에 됩니다.</p></div>`;
    }
    $('#sys').innerHTML = `<div class="syspanel">${h}</div>`;
  }
  onSysClick(e) {
    if (e.target.id === 'sys') return this.closeSys(); // 바깥 클릭
    const t = e.target.closest('button');
    if (!t || t.disabled) return;
    sfx('ui');
    const d = t.dataset;
    if (d.slotsave) { this.g.saveToSlot(+d.slotsave); return this.closeSys(); }
    if (d.slotload) { this.closeSys(); this.close(); return this.g.loadGame(+d.slotload); }
    const a = d.sys;
    if (a === 'resume') return this.closeSys();
    if (a === 'save' || a === 'load' || a === 'menu') { this.sys = a; return this.renderSys(); }
    if (a === 'settings') { this.closeSys(); return this.open('settings'); }
    if (a === 'title') { this.closeSys(); this.close(); return this.g.toTitle(); }
    if (a === 'quit') { this.closeSys(); this.close(); return this.g.quitGame(); }
  }

  // 시네마틱: shots = [{ bg, img?(EMBED 키), pan?:{from:[x%,y%,scale],to:[...]}, who?, fx?, sprites:[...], lines:[...], dur }]
  cinematic(shots, onDone) {
    this.mode = 'cine';
    const el = document.querySelector('#cine');
    el.classList.add('show');
    let i = 0, timer = null, done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      window.removeEventListener('keydown', key, true);
      el.classList.add('out');
      setTimeout(() => { el.classList.remove('show', 'out'); el.innerHTML = ''; this.mode = null; onDone && onDone(); this.pumpBanner(); }, 600);
    };
    const next = () => {
      if (i >= shots.length) return finish();
      const sh = shots[i++], dur = sh.dur || 4200;
      const uri = sh.img && window.EMBED && window.EMBED[sh.img];
      // 일러스트가 있으면 대체 스프라이트는 숨긴다
      const spr = (uri ? [] : sh.sprites || []).map((p) => `<img class="spr ${p.anim || ''}" src="${p.src}" style="left:${p.x}%;top:${p.y}%;--s:${p.s || 6};animation-delay:${p.delay || 0}s">`).join('');
      const who = sh.who ? `<span class="who">${esc(sh.who)}</span>` : '';
      const lines = (sh.lines || []).map((t, k) => `<p style="animation-delay:${0.4 + k * 1.1}s">${esc(t)}</p>`).join('');
      const bg = uri ? `<div class="kb" style="background-image:url(${uri})"></div>` : '';
      el.innerHTML = `<div class="shot ${sh.fx || ''}" style="${!uri && sh.bg ? `--bg:url(${sh.bg})` : ''}">${bg}${spr}<div class="cap">${who}${lines}</div></div>
        <div class="bars"></div><div class="skip">Space 다음 · Esc 건너뛰기</div>`;
      // Ken Burns: 시작 변환 적용 후 도착 변환 + transition (모션 줄이기면 도착 상태로 바로 고정)
      const kb = el.querySelector('.kb');
      if (kb && sh.pan) {
        const tf = ([x, y, sc]) => `transform-origin:${x}% ${y}%;transform:scale(${sc})`;
        if (reduced()) kb.style.cssText += ';' + tf(sh.pan.to);
        else {
          kb.style.cssText += ';' + tf(sh.pan.from);
          void kb.offsetWidth;
          kb.style.transition = `transform ${dur}ms linear`;
          kb.style.cssText += ';' + tf(sh.pan.to);
        }
      }
      timer = setTimeout(next, dur);
    };
    const key = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); finish(); }
      else if (e.key === ' ' || e.key === 'Enter') { e.stopPropagation(); e.preventDefault(); clearTimeout(timer); next(); }
    };
    window.addEventListener('keydown', key, true);
    el.onclick = () => { clearTimeout(timer); next(); };
    next();
  }

  // 튜토리얼 안내 상자
  tip(text) {
    const el = document.querySelector('#tip');
    if (!text) { el.classList.remove('show'); return; }
    el.innerHTML = text;
    el.classList.add('show');
  }

  tab_settings() {
    const st = this.g.settings;
    return `<div class="settings">
      <label>효과음 <input type="range" min="0" max="1" step="0.05" value="${st.volume}" data-set="volume"></label>
      <label>음악 <input type="range" min="0" max="1" step="0.05" value="${st.musicVol ?? 0.6}" data-set="musicVol"></label>
      <label>환경음 <input type="range" min="0" max="1" step="0.05" value="${st.ambVol ?? 0.6}" data-set="ambVol"></label>
      <label><input type="checkbox" ${st.shake ? 'checked' : ''} data-set="shake"> 화면 흔들림</label>
      <label><input type="checkbox" ${st.dmgNumbers ? 'checked' : ''} data-set="dmgNumbers"> 피해 숫자 표시</label>
      <label><input type="checkbox" ${st.keyHints ? 'checked' : ''} data-set="keyHints"> 키 안내 표시</label>
      <label><input type="checkbox" ${st.hints !== false ? 'checked' : ''} data-set="hints"> 뭉치 귀띔 (30초 멈추면 힌트)</label>
      <div class="row"><button data-act="save">지금 저장</button><button data-act="title">타이틀로</button></div>
      <p class="dim">조작(메이플식): 방향키 이동 · Ctrl 공격 · A/S/D/F/G/H 스킬 · Del 물약 · Space 대화/상호작용 · I 가방 · E 장비·프로필 · K 스킬 · U 도감 · B 마을 귀환 · M 지도 · Esc 메뉴. 출입구는 밟으면 이동</p>
      <p class="dim">설정과 진행은 이 브라우저에 자동 저장됩니다 (지역 이동·연성·보스 처치·침대).</p></div>`;
  }

  cauldronView() {
    const s = this.state;
    const counts = {};
    for (const id of this.pot) counts[id] = (counts[id] || 0) + 1;
    const ids = Object.keys(s.inv).filter((k) => s.inv[k] > 0 && ITEMS[k].kind !== 'equip');
    const list = ids
      .map((id) => {
        const left = s.inv[id] - (counts[id] || 0);
        return `<button class="card pick ${left ? '' : 'dim'}" data-pot="${id}" ${left ? '' : 'disabled'}>${icon(id)}<div><b>${esc(ITEMS[id].name)}</b> <i>×${left}</i></div></button>`;
      })
      .join('');
    const pot = Array.from({ length: this.potCap() }, (_, i) => i)
      .map((i) => (this.pot[i] ? `<button class="potslot full" data-unpot="${i}">${icon(this.pot[i])}<small>${esc(ITEMS[this.pot[i]].name)}</small></button>` : '<div class="potslot"><small>비어 있음</small></div>'))
      .join('<span class="plus">+</span>');
    const hints = RECIPES.filter((r) => isKnown(s, r) || (s.recipes[r.id] || 0) >= 1)
      .map((r) => `<button class="mini" data-fill="${r.id}" title="재료 자동 채우기">${esc(ITEMS[r.id].name)}${isKnown(s, r) ? '' : ` <small>${esc(hintText(r, s.recipes[r.id]))}</small>`}</button>`)
      .join('');
    return `<div class="cauldron"><div class="pot-row">${pot}<button class="brew" data-brew ${this.pot.length >= 2 ? '' : 'disabled'}>연성!</button></div>
      <p class="dim">재료를 2~${this.potCap()}개 골라 솥에 넣으세요. 물약 조합에 솥 촉매를 하나 더 넣으면 두 병이 나옵니다. 모르는 조합도 실험할 수 있어요. 실패하면 찌꺼기가 나옵니다.</p>
      ${hints ? `<div class="known"><small>아는 조합</small> ${hints}</div>` : ''}
      <div class="grid">${list || '<p class="empty">넣을 재료가 없다.</p>'}</div></div>`;
  }

  shopView() {
    const s = this.state;
    if (this.shopTab === 'up') return this.upgradeView();
    if (this.shopTab === 'buy')
      return `<div class="grid">${(this.shopList || SHOP).map((id) => `<div class="card">${icon(id)}<div><b>${esc(upName(s, id, ITEMS[id].name))}</b> <i>${ITEMS[id].price} G</i><p>${esc(ITEMS[id].desc)}</p>
        <button class="mini" data-buy="${id}" ${s.gold >= ITEMS[id].price ? '' : 'disabled'}>사기</button></div></div>`).join('')}</div>`;
    const ids = Object.keys(s.inv).filter((k) => s.inv[k] > 0 && ITEMS[k].kind !== 'key');
    if (!ids.length) return '<p class="empty">팔 물건이 없다.</p>';
    return `<div class="grid">${ids.map((id) => `<div class="card">${icon(id)}<div><b>${esc(upName(s, id, ITEMS[id].name))}</b> <i>×${s.inv[id]}</i><p>${Math.max(1, Math.floor(ITEMS[id].price / 2))} G에 판매</p>
      <button class="mini" data-sell="${id}">팔기</button></div></div>`).join('')}</div>`;
  }

  // 강화 탭: 장착 중인 장비만. 다음 단계 스탯 미리보기 + 비용
  upgradeView() {
    const s = this.state, NM = { hp: '체력', mp: '마력', atk: '공격', def: '방어', spd: '이동' };
    const ids = Object.values(s.equip).filter(Boolean);
    if (!ids.length) return '<p class="empty">장착한 장비가 없다.</p>';
    return `<div class="grid">${ids.map((id) => {
      const lv = upLv(s, id), c = upCost(lv), it = ITEMS[id];
      const prev = Object.entries(it.stats || {}).map(([k, v]) => `${NM[k] || k} ${upStat(s, id, v)}${c ? ` → ${upStat({ equipLv: { [id]: lv + 1 } }, id, v)}` : ''}`).join(', ');
      const need = c ? `${c.gold} G + ${Object.entries(c.mat).map(([m, n]) => `${ITEMS[m].name} ${s.inv[m] || 0}/${n}`).join(', ')}` : '';
      return `<div class="card">${icon(id)}<div><b>${esc(it.name)}${lv ? ` +${lv}` : ''}</b> <i>${lv}/${MAX_UP}</i><p>${esc(prev)}</p>
        ${c ? `<p>${esc(need)}</p><button class="mini" data-up="${id}" ${canUpgrade(s, id) ? '' : 'disabled'}>강화</button>` : '<p>최대 강화</p>'}</div></div>`;
    }).join('')}</div>`;
  }

  onWinClick(e) {
    const t = e.target.closest('button, input');
    if (!t) return;
    const d = t.dataset;
    if ('close' in d) return this.close();
    if (t.tagName === 'INPUT') {
      const key = d.set;
      const val = t.type === 'checkbox' ? t.checked : +t.value;
      this.g.setSetting(key, val);
      return;
    }
    sfx('ui');
    if (d.slide) return this.slide(+d.slide, t);
    if (d.qtab) this.qTab = d.qtab;
    else if (d.ctab) this.cTab = d.ctab;
    else if (d.stab) { this.sTab = d.stab; this.pickSkill = null; }
    else if (d.unlock) this.g.unlockNode(d.unlock);
    else if (d.tab) { this.tab = d.tab; this.pickSkill = null; }
    else if (d.shoptab) this.shopTab = d.shoptab;
    else if (d.use) this.g.useItem(d.use);
    else if (d.quick) this.state.quick = d.quick;
    else if (d.unequip) this.g.unequip(d.unequip);
    else if (d.invest) { this.g.investSkill(d.invest); }
    else if (d.tierup) { this.g.tierUpSkill(d.tierup); }
    else if (d.skill) this.pickSkill = this.pickSkill === d.skill ? null : d.skill;
    else if (d.assign !== undefined && d.assign !== '') {
      if (this.pickSkill) { this.g.assignSlot(+d.assign, this.pickSkill); this.pickSkill = null; }
      else this.g.assignSlot(+d.assign, null);
    } else if (d.pot) { if (this.pot.length < this.potCap()) this.pot.push(d.pot); }
    else if (d.unpot !== undefined) this.pot.splice(+d.unpot, 1);
    else if (d.fill) this.fillRecipe(d.fill);
    else if ('brew' in d) { this.g.brew(this.pot); this.pot = []; }
    else if (d.up) this.g.upgradeEquip(d.up);
    else if (d.buy) this.g.buy(d.buy);
    else if (d.sell) this.g.sell(d.sell);
    else if (d.act === 'save') this.g.saveNow();
    else if (d.act === 'title') { this.close(); this.g.toTitle(); return; }
    else if (d.act === 'resume') return this.close();
    else if (d.act === 'settings') this.tab = 'settings';
    else if (d.act === 'load') { this.openSys('load'); return; }
    else if (d.act === 'quit') { this.close(); this.g.quitGame(); return; }
    if (this.mode) this.render();
  }

  fillRecipe(id) {
    const r = RECIPES.find((x) => x.id === id);
    const open = isKnown(this.state, r);
    const shown = open ? r.in : r.in.slice(0, this.state.recipes[id] || 1);
    const need = {};
    for (const m of shown) need[m] = (need[m] || 0) + 1;
    for (const [m, n] of Object.entries(need))
      if ((this.state.inv[m] || 0) < n) return this.toast(`${ITEMS[m].name}이(가) 부족하다`, '#f5b7b1');
    this.pot = [...shown];
    if (!open) this.toast('나머지 재료는 직접 찾아보자', '#fff3a0');
  }

  // ---------- 타이틀 / 엔딩 ----------
  /** 게임 안 확인 팝업(브라우저 confirm 대신). Enter = 확인, Esc = 취소 */
  confirmBox({ title, text, yes = '확인', no = '취소', danger = false }, onYes, onNo) {
    const el = $('#modal');
    el.innerHTML = `<div class="mpanel" role="dialog" aria-modal="true"><h3>${esc(title)}</h3><p>${text}</p>
      <div class="mbtns"><button data-m="no">${esc(no)}<small>Esc</small></button><button data-m="yes" class="${danger ? 'danger' : 'primary'}">${esc(yes)}<small>Enter</small></button></div></div>`;
    el.classList.add('show');
    const done = (ok) => { el.classList.remove('show'); el.innerHTML = ''; window.removeEventListener('keydown', key, true); sfx('ui'); (ok ? onYes : onNo)?.(); };
    const key = (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); done(true); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false); } };
    window.addEventListener('keydown', key, true);
    el.onclick = (e) => { const b = e.target.closest('[data-m]'); if (b) done(b.dataset.m === 'yes'); else if (e.target === el) done(false); };
    el.querySelector('[data-m=no]').focus();
  }

  /** 타이틀: 새로 시작/이어하기 → 슬롯(1~5) 고르기. onNew(n)·onLoad(n) */
  title(hasSave, onNew, onLoad) {
    this.mode = 'title';
    const el = $('#title');
    const main = () => `<div class="title-box"><h1>솥의 견습생</h1><p class="sub">CAULDRON APPRENTICE</p>
      <button data-t="new">새로 시작</button>${hasSave ? '<button data-t="load">이어하기</button>' : ''}
      <p class="dim">방향키 이동 · Ctrl 공격 · A~H 스킬 · B 마을 귀환 · Space 대화 · 마우스로 UI</p><p class="tiny">v${__VERSION__} · 이펙트 pixelfx (MIT) · 그래픽 VARCO</p></div>`;
    const pick = (act) => `<div class="title-box"><h1>${act === 'new' ? '새로 시작할 슬롯' : '이어할 슬롯'}</h1>${this.slotListHtml(act)}
      ${act === 'new' ? '<p class="dim">저장이 있는 슬롯을 고르면 덮어씁니다.</p>' : ''}<button data-t="back">← 뒤로</button></div>`;
    el.innerHTML = main();
    el.classList.add('show');
    el.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      const d = b.dataset;
      if (d.t === 'new' || d.t === 'load') { el.innerHTML = pick(d.t); return; }
      if (d.t === 'back') { el.innerHTML = main(); return; }
      const n = +(d.slotnew || d.slotload);
      if (!n) return;
      const go = () => { el.classList.remove('show'); this.mode = null; d.slotnew ? onNew(n) : onLoad(n); };
      const row = this.g.slotRows()[n - 1];
      if (d.slotnew && row.label) return this.confirmBox({ title: `슬롯 ${n} 덮어쓰기`, text: `<b>${esc(row.label)}</b> <small>${esc(row.sub)}</small><br>이 진행을 지우고 새로 시작할까요? 지운 진행은 되돌릴 수 없어요.`, yes: '덮어쓰고 시작', no: '취소', danger: true }, go);
      go();
    };
  }
  ending(s, onContinue, endingId) {
    this.mode = 'end';
    const e = ENDINGS[endingId];
    const E = e ? [e.title, e.sub, e.last] : ['마법서 완성', '세 군주가 정화되었다', '뭉치가 처음으로 조용히 웃었다.'];
    const el = $('#title');
    const m = Math.floor(s.playTime / 60);
    const known = RECIPES.filter((r) => s.brewed[r.id]).length;
    el.innerHTML = `<div class="title-box"><h1>${esc(E[0])}</h1><p class="sub">${esc(E[1])}</p>
      <p>${esc(E[2])}</p>
      <p class="dim">레벨 ${s.lv} · 플레이 ${m}분 · 조합 ${known}/${RECIPES.length}</p><button data-t="c">계속 탐험하기</button><p class="tiny">데모 클리어 — 플레이해 주셔서 고마워요</p></div>`;
    el.classList.add('show');
    el.onclick = (e) => {
      if (!e.target.closest('[data-t]')) return;
      el.classList.remove('show');
      this.mode = null;
      onContinue();
    };
  }

  // ---------- 미니맵 ----------
  /** 맵 id·테마는 state.map(enterMap이 먼저 설정)에서 읽는다 */
  setMinimap(grid, show, world = false) {
    const cv = $('#minimap');
    cv.style.display = show ? 'block' : 'none';
    this.mini = null;
    if (!show) return;
    const w = grid[0].length, h = grid.length, k = 3;
    const id = this.state.map;
    const base = document.createElement('canvas');
    base.width = w * k; base.height = h * k;
    const fog = fogDecode(this.state.explored?.[id], w, h);
    this.mini = { base, k, world, grid, fog, id, pal: MINI_PAL[MAPS[id]?.theme] || MINI_PAL.town, ctx: cv.getContext('2d'), cv };
    this.paintMiniBase();
    // 큰 월드는 플레이어 주변 창만, 작은 맵은 전체
    cv.width = world ? 150 : Math.min(150, base.width);
    cv.height = world ? 100 : Math.round((cv.width / base.width) * base.height);
  }
  /** 기본 지형 캔버스 — 탐험 영역이 바뀔 때만 다시 그린다 (미탐험 칸은 어둡게) */
  paintMiniBase() {
    const { base, k, grid, fog, pal } = this.mini;
    const c = base.getContext('2d');
    const w = grid[0].length;
    for (let y = 0; y < grid.length; y++)
      for (let x = 0; x < w; x++) {
        c.fillStyle = !fogHas(fog, x, y) ? MINI_FOG : pal[MINI_KIND[grid[y][x]] || 'floor'];
        c.fillRect(x * k, y * k, k, k);
      }
  }
  /** 플레이어 주변 공개 → 바뀌었으면 기본 캔버스 갱신 + 세이브용 base64 기록 */
  revealMini(px, py) {
    const m = this.mini;
    if (!m || !fogReveal(m.fog, px, py)) return;
    this.paintMiniBase();
    (this.state.explored ||= {})[m.id] = fogEncode(m.fog);
  }
  /** 마크 하나 그리기. 색으로 종류 판별(extras.mapMarks 형식 유지): 글리프 or 점 */
  drawMark(c, a, b, col, r, big) {
    const g = MINI_GLYPH[col];
    if (!g) { c.fillStyle = col; c.fillRect(a - r / 2, b - r / 2, r, r); return; }
    c.font = `bold ${big ? 15 : 10}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 2.5; c.strokeStyle = '#000c'; c.strokeText(g, a, b);
    c.fillStyle = col; c.fillText(g, a, b);
  }
  /** 플레이어 방향 화살표 (ang: 라디안) */
  drawArrow(c, a, b, ang, s) {
    c.save(); c.translate(a, b); c.rotate(ang);
    c.beginPath(); c.moveTo(s, 0); c.lineTo(-s * 0.8, s * 0.75); c.lineTo(-s * 0.35, 0); c.lineTo(-s * 0.8, -s * 0.75); c.closePath();
    c.fillStyle = '#2ad4c0'; c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.fill(); c.stroke();
    c.restore();
  }
  drawMinimap(px, py, marks, ang = 0) {
    const m = this.mini;
    if (!m) return;
    this.revealMini(px, py);
    const { ctx, cv, base, k, fog } = m;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, cv.width, cv.height);
    let sx = 0, sy = 0, sw = base.width, sh = base.height, sc = cv.width / base.width;
    if (m.world) { sc = 1; sw = cv.width; sh = cv.height; sx = Math.max(0, Math.min(base.width - sw, px * k - sw / 2)); sy = Math.max(0, Math.min(base.height - sh, py * k - sh / 2)); }
    ctx.drawImage(base, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
    const pt = (x, y) => [(x * k - sx) * sc, (y * k - sy) * sc];
    for (const [x, y, col, r = 2] of marks) {
      if (col !== PIN_COL && col !== PIN_SUB && !fogHas(fog, Math.floor(x), Math.floor(y))) continue; // 안 가 본 곳의 표시는 숨김(목표 핀 제외)
      const [a, b] = pt(x, y);
      if (a < 0 || b < 0 || a > cv.width || b > cv.height) continue;
      this.drawMark(ctx, a, b, col, r, false);
    }
    const [a, b] = pt(px, py);
    this.drawArrow(ctx, a, b, ang, 5);
  }
  castBar(name, dur) {
    const el = $('#castbar');
    if (!name) { el.classList.remove('show'); return; }
    el.innerHTML = `<small>${esc(name)}</small><div class="cb"><i style="animation-duration:${dur}s"></i></div>`;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }
  setCoords(text) { const el = $('#coords'); if (el && el.textContent !== text) el.textContent = text; }

  /** 전체 지도 (M) — 미니맵과 같은 팔레트·안개·아이콘 + 지역 연결도 */
  worldMap(name, marks, px, py, ang = 0) {
    const m = this.mini;
    if (!m) return;
    this.revealMini(px, py);
    this.mode = 'win';
    $('#win').classList.add('show');
    const k = Math.max(2, Math.min(6, Math.floor(Math.min(window.innerWidth * 0.8 / (m.base.width / 3), window.innerHeight * 0.55 / (m.base.height / 3)))));
    let seen = 0;
    const w = m.grid[0].length, h = m.grid.length;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (fogHas(m.fog, x, y)) seen++;
    // 던전 안이면 부모 지역을 강조하고 던전 이름을 표시
    const PARENT = { d1: 'forest', d1b: 'forest', d2: 'volcano', d2b: 'volcano', d3: 'cathedral', d3b: 'cathedral' };
    const at = PARENT[m.id] || m.id, fl = this.state.flags || {};
    const node = (id, label, area, lock) => `<i class="hub${at === id ? ' here' : ''}${lock ? ' lock' : ''}" style="grid-area:${area}">${label}${lock ? ' 🔒' : ''}</i>`;
    const hub = `<div class="maphub">${node('distillery', '증류소', '1/2', !fl.boss3)}${node('forest', '포자 숲', '2/1')}${node('town', '마을', '2/2')}${node('volcano', '화산', '2/3', !fl.boss1)}${node('cathedral', '성당', '3/2', !fl.boss2)}</div>${PARENT[m.id] ? `<small class="dim">현재 위치: ${esc(MAPS[m.id].name)}</small>` : ''}`;
    $('#win').innerHTML = `<div class="panel wide"><header><h2>${esc(name)} 지도 <small>탐험 ${Math.round((seen / (w * h)) * 100)}%</small></h2><button class="x" data-close>✕</button></header><div class="body mapbody">${hub}<canvas id="bigmap" class="mapframe"></canvas>
      <div class="maplegend"><span class="lg" data-g="▲" style="--c:#2ad4c0">나</span><span class="lg" data-g="☠" style="--c:#ff3b3b">보스</span><span class="lg" data-g="■" style="--c:#ff8a8a">몬스터</span><span class="lg" data-g="◆" style="--c:#c39bd3">출입구</span><span class="lg" data-g="●" style="--c:#f7dc6f">NPC</span><span class="lg" data-g="▣" style="--c:#f1c40f">보물상자</span><span class="lg" data-g="⚑" style="--c:#5dade2">갇힌 사람</span><span class="lg" data-g="♨" style="--c:#2ad4c0">솥</span><span class="lg" data-g="$" style="--c:#e8a33d">상점·대장간</span><span class="lg" data-g="Z" style="--c:#9fa8ff">휴식처</span><span class="lg" data-g="★" style="--c:#ffd166">메인 목표</span><span class="lg" data-g="☆" style="--c:#5ee6d0">서브 목표</span></div></div><footer>M / Esc 닫기</footer></div>`;
    const cv = $('#bigmap'), sc = k / 3;
    cv.width = m.base.width * sc; cv.height = m.base.height * sc;
    const c = cv.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.drawImage(m.base, 0, 0, cv.width, cv.height);
    for (const [x, y, col, r = 2] of marks) {
      if (col !== PIN_COL && col !== PIN_SUB && !fogHas(m.fog, Math.floor(x), Math.floor(y))) continue;
      this.drawMark(c, x * k, y * k, col, r * 2, true);
    }
    this.drawArrow(c, px * k, py * k, ang, 8);
  }

  /** 보스 등장 카드 (레터박스) */
  bossCard(name, sub) {
    const el = $('#bosscard');
    if (!name) { el.classList.remove('show'); return; }
    el.innerHTML = `<div class="lb top"></div><div class="lb bot"></div><div class="bc"><small>${esc(sub || '')}</small><b>${esc(name)}</b></div>`;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }

  /** 낚시 미니게임: 찌가 초록 칸에 있을 때 Space */
  fishing(lake, done) {
    this.mode = 'fish';
    const el = $('#fish');
    const zoneW = lake ? 18 : 24, zone = 15 + rand() * (70 - zoneW);
    el.innerHTML = `<div class="fbox"><b>${lake ? '거울 호수' : '물가'} 낚시</b><div class="fbar"><i class="zone" style="left:${zone}%;width:${zoneW}%"></i><i class="gold" style="left:${zone + zoneW / 2 - 2}%"></i><i class="bob"></i></div><small>Space — 찌가 초록 칸에 왔을 때! (Esc 포기)</small></div>`;
    el.classList.add('show');
    const bob = el.querySelector('.bob');
    let t = 0, dir = 1, pos = 0, raf = 0, finished = false;
    const speed = lake ? 95 : 70;
    let last = performance.now();
    const tick = (now) => {
      const dt = (now - last) / 1000; last = now; t += dt;
      pos += dir * speed * dt * (1 + Math.sin(t * 3) * 0.35);
      if (pos > 100) { pos = 100; dir = -1; } else if (pos < 0) { pos = 0; dir = 1; }
      bob.style.left = pos + '%';
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const end = (ok, q) => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', key, true);
      el.classList.remove('show');
      this.mode = null;
      done(ok, q);
    };
    const key = (e) => {
      if (e.key === ' ') { e.preventDefault(); e.stopImmediatePropagation(); const ok = pos >= zone && pos <= zone + zoneW; const center = 1 - Math.abs(pos - (zone + zoneW / 2)) / (zoneW / 2); end(ok, ok ? center : 0); }
      else if (e.key === 'Escape') { e.stopImmediatePropagation(); end(false, 0); }
    };
    setTimeout(() => window.addEventListener('keydown', key, true), 150);
  }

}
