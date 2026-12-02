// DOM UI: HUD · 창(가방/프로필/스킬/도감/설정) · 솥 · 상점 · 대화 · 타이틀
import { ITEMS, RECIPES, SKILLS, ENEMIES, SHOP, expToNext } from './data.js';
import { stats, maxSlots } from './state.js';
import { sfx } from './audio.js';

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const KEYS = ['A', 'S', 'D', 'F'];
const TABS = [['system', '메뉴', 'Esc'], ['bag', '가방', 'I'], ['profile', '프로필', 'E'], ['skills', '스킬', 'K'], ['codex', '도감', 'B'], ['settings', '설정', '']];

function icon(id, cls = '') {
  const it = ITEMS[id];
  if (!it) return '';
  const shape = it.kind === 'potion' || it.kind === 'key' ? 'potion' : it.kind === 'equip' ? 'equip' : 'mat';
  return `<span class="ico ${shape} ${cls}" style="--c:${it.color}"></span>`;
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
  isBlocking() { return this.mode !== null; }

  bind() {
    $('#win').addEventListener('click', (e) => this.onWinClick(e));
    $('#dialog').addEventListener('click', () => this.advance());
    $('#slots').addEventListener('click', (e) => {
      const el = e.target.closest('[data-slot]');
      if (!el) return;
      this.open('skills');
    });
    $('#menu-btns').addEventListener('click', (e) => {
      const b = e.target.closest('[data-open]');
      if (b) { sfx('ui'); this.toggle(b.dataset.open); }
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
  hud(cool, force = false) {
    const s = this.state;
    if (!s) return;
    this.hudTick++;
    if (!force && this.hudTick % 4) return;
    const st = stats(s);
    $('#hp-fill').style.width = `${(100 * s.hp) / st.hp}%`;
    $('#mp-fill').style.width = `${(100 * s.mp) / st.mp}%`;
    $('#hp-txt').textContent = `${Math.ceil(s.hp)} / ${st.hp}`;
    $('#mp-txt').textContent = `${Math.floor(s.mp)} / ${st.mp}`;
    $('#lv').textContent = `Lv.${s.lv}`;
    $('#exp-fill').style.width = `${(100 * s.exp) / expToNext(s.lv)}%`;
    $('#gold').textContent = `${s.gold} G`;
    const n = maxSlots(s);
    let html = '';
    for (let i = 0; i < 4; i++) {
      const id = s.slots[i];
      const locked = i >= n;
      const sk = id && SKILLS[id];
      const c = id ? cool[id] || 0 : 0;
      const pct = sk ? Math.min(1, c / sk.cd) : 0;
      const lowmp = sk && s.mp < sk.mp;
      html += `<div class="slot ${locked ? 'locked' : ''} ${lowmp ? 'lowmp' : ''}" data-slot="${i}" title="${sk ? esc(sk.name + ' — ' + sk.desc) : ''}">
        ${sk ? `<span class="sk" style="--c:${sk.color}">${esc(sk.name.slice(0, 2))}</span>` : locked ? '<span class="lock">Lv4</span>' : ''}
        ${pct > 0 ? `<span class="cd" style="--p:${pct}"></span>` : ''}
        <b class="key">${KEYS[i]}</b></div>`;
    }
    const q = s.quick;
    const qn = q ? s.inv[q] || 0 : 0;
    html += `<div class="slot quick ${qn ? '' : 'empty'}" title="퀵 물약 (Del)">${q ? icon(q) : ''}<i class="cnt">${qn || ''}</i><b class="key">Del</b></div>`;
    $('#slots').innerHTML = html;
    const bf = [];
    if (s.buffs.rage > 0) bf.push(`<span class="buff" style="--c:#ff8c00">분노 ${Math.ceil(s.buffs.rage)}s</span>`);
    if (s.buffs.light > 0) bf.push(`<span class="buff" style="--c:#fff3a0">빛 ${Math.ceil(s.buffs.light)}s</span>`);
    $('#buffs').innerHTML = bf.join('');
    document.body.classList.toggle('nohints', !this.g.settings.keyHints);
  }

  setArea(name, objective) {
    $('#area').textContent = name;
    $('#objective').textContent = objective || '';
    const el = $('#area-banner');
    el.textContent = name;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
  }
  setObjective(text) { $('#objective').textContent = text; }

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

  toast(text, color = '#e8f6f3') {
    const el = document.createElement('div');
    el.className = 'toast';
    el.style.setProperty('--c', color);
    el.textContent = text;
    $('#toasts').appendChild(el);
    setTimeout(() => el.remove(), 2600);
    const all = $('#toasts').children;
    if (all.length > 5) all[0].remove();
  }

  // ---------- 대화 ----------
  dialog(speaker, lines, onDone) {
    this.dlg = { speaker, lines: [...lines], onDone };
    this.mode = 'dialog';
    $('#dialog').classList.add('show');
    this.showLine();
  }
  showLine() {
    const d = this.dlg;
    $('#dlg-name').textContent = d.speaker;
    $('#dlg-text').textContent = d.lines[0];
  }
  advance() {
    if (this.mode !== 'dialog') return;
    sfx('ui');
    this.dlg.lines.shift();
    if (this.dlg.lines.length) return this.showLine();
    $('#dialog').classList.remove('show');
    const cb = this.dlg.onDone;
    this.dlg = null;
    this.mode = null;
    if (cb) cb();
  }

  // ---------- 창 ----------
  toggle(tab) {
    if (this.mode === 'win' && this.tab === tab) return this.close();
    this.open(tab);
  }
  open(tab) {
    if (this.mode === 'dialog' || this.mode === 'title' || this.mode === 'end') return;
    this.tab = tab;
    this.mode = 'win';
    this.pickSkill = null;
    $('#win').classList.add('show');
    this.render();
  }
  openCauldron() { this.mode = 'cauldron'; this.pot = []; $('#win').classList.add('show'); this.render(); }
  openShop() { this.mode = 'shop'; this.shopTab = 'buy'; $('#win').classList.add('show'); this.render(); }
  close() {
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
      head = `<h2>피오나의 물약 가게</h2><nav class="tabs"><button class="${this.shopTab === 'buy' ? 'on' : ''}" data-shoptab="buy">사기</button><button class="${this.shopTab === 'sell' ? 'on' : ''}" data-shoptab="sell">팔기</button></nav>`;
      body = this.shopView();
    }
    $('#win').innerHTML = `<div class="panel"><header>${head}<button class="x" data-close>✕</button></header><div class="body">${body}</div><footer>골드 <b>${s.gold} G</b></footer></div>`;
  }

  tab_bag() {
    const s = this.state;
    const ids = Object.keys(s.inv).filter((k) => s.inv[k] > 0);
    if (!ids.length) return '<p class="empty">가방이 비었다.</p>';
    const order = { potion: 0, key: 1, equip: 2, mat: 3 };
    ids.sort((a, b) => order[ITEMS[a].kind] - order[ITEMS[b].kind]);
    return `<div class="grid">${ids
      .map((id) => {
        const it = ITEMS[id];
        const act = it.kind === 'potion' ? '사용' : it.kind === 'equip' ? '장착' : '';
        const quick = it.kind === 'potion' ? `<button class="mini" data-quick="${id}">${s.quick === id ? '퀵(Del) 지정됨' : '퀵(Del) 지정'}</button>` : '';
        return `<div class="card" title="${esc(it.desc)}">${icon(id)}<div><b>${esc(it.name)}</b> <i>×${s.inv[id]}</i><p>${esc(it.desc)}</p>
          ${act ? `<button class="mini" data-use="${id}">${act}</button>` : ''}${quick}</div></div>`;
      })
      .join('')}</div>`;
  }

  tab_profile() {
    const s = this.state;
    const st = stats(s);
    const eq = (slot, label) => {
      const id = s.equip[slot];
      return `<div class="eq">${id ? icon(id) : '<span class="ico none"></span>'}<div><small>${label}</small><b>${id ? esc(ITEMS[id].name) : '없음'}</b>${id ? `<p>${esc(ITEMS[id].desc)}</p><button class="mini" data-unequip="${slot}">해제</button>` : ''}</div></div>`;
    };
    const need = expToNext(s.lv);
    const h = Math.floor(s.playTime / 3600), m = Math.floor((s.playTime % 3600) / 60);
    return `<div class="profile">
      <div class="who"><div class="portrait big"></div><div><h3>리나 <small>견습 연금술사</small></h3>
        <p>Lv.${s.lv} · 경험치 ${s.exp} / ${need}</p><div class="bar exp"><span style="width:${(100 * s.exp) / need}%"></span></div>
        <p class="dim">플레이 ${h}시간 ${m}분 · 정화한 군주 ${['boss1', 'boss2', 'boss3'].filter((b) => s.flags[b]).length}/3</p></div></div>
      <div class="stats">
        <div><small>체력</small><b>${Math.ceil(s.hp)} / ${st.hp}</b></div>
        <div><small>마력</small><b>${Math.floor(s.mp)} / ${st.mp}</b></div>
        <div><small>공격</small><b>${st.atk}</b></div>
        <div><small>방어</small><b>${st.def}</b></div>
        <div><small>이동</small><b>${st.spd}</b></div>
        <div><small>스킬 슬롯</small><b>${maxSlots(s)}</b></div>
      </div>
      <div class="equips">${eq('staff', '지팡이')}${eq('robe', '로브')}${eq('charm', '장신구')}</div></div>`;
  }

  tab_skills() {
    const s = this.state;
    const n = maxSlots(s);
    const slots = [0, 1, 2, 3]
      .map((i) => {
        const id = s.slots[i];
        const locked = i >= n;
        return `<div class="aslot ${locked ? 'locked' : ''} ${this.pickSkill ? 'ready' : ''}" data-assign="${locked ? '' : i}">
          <b>${KEYS[i]}</b>${locked ? '<small>Lv4 해금</small>' : id ? `<span style="color:${SKILLS[id].color}">${esc(SKILLS[id].name)}</span>` : '<small>비어 있음</small>'}</div>`;
      })
      .join('');
    const all = Object.entries(SKILLS)
      .map(([id, sk]) => {
        const has = s.skills.includes(id);
        return `<div class="card skill ${has ? '' : 'locked'} ${this.pickSkill === id ? 'picked' : ''}" ${has ? `draggable="true" data-skill="${id}"` : ''}>
          <span class="sk" style="--c:${has ? sk.color : '#444'}">${has ? esc(sk.name.slice(0, 2)) : '?'}</span>
          <div><b>${has ? esc(sk.name) : '봉인된 마법서'}</b><p>${has ? `${esc(sk.desc)} · 마력 ${sk.mp} · 재사용 ${sk.cd}s` : '군주를 정화하면 페이지를 되찾는다.'}</p></div></div>`;
      })
      .join('');
    return `<p class="dim">스킬을 클릭(또는 끌어서)한 뒤 슬롯을 클릭해 지정하세요.</p><div class="aslots">${slots}</div><div class="grid">${all}</div>`;
  }

  tab_codex() {
    const s = this.state;
    const rec = RECIPES.map((r) => {
      const lv = s.recipes[r.id] || 0;
      const it = ITEMS[r.id];
      if (!lv) return `<div class="card unknown"><span class="ico q">?</span><div><b>???</b><p>아직 모르는 조합.</p></div></div>`;
      const shown = lv >= 2 ? r.in.length : 1;
      const parts = r.in.map((m, i) => (i < shown ? `${icon(m, 'sm')}${esc(ITEMS[m].name)}` : '<span class="q">?</span>')).join(' + ');
      return `<div class="card ${lv >= 2 ? 'done' : 'hint'}">${icon(r.id)}<div><b>${esc(it.name)}</b> ${lv >= 2 ? '<em>제작함</em>' : '<em class="h">힌트</em>'}<p>${parts}</p></div></div>`;
    }).join('');
    const known = RECIPES.filter((r) => (s.recipes[r.id] || 0) >= 2).length;
    const mobs = Object.entries(ENEMIES)
      .map(([id, e]) => (s.seen[id] ? `<span class="mob">${esc(e.name)} <small>→ ${esc(ITEMS[e.drop[0]].name)}</small></span>` : '<span class="mob q">???</span>'))
      .join('');
    return `<p class="dim">조합 ${known} / ${RECIPES.length} · 쪽지·비석·상인·퍼즐·마법서에서 힌트를 얻을 수 있다.</p><div class="grid">${rec}</div><h4>몬스터 도감</h4><div class="mobs">${mobs}</div>`;
  }

  tab_system() {
    const info = this.g.saveInfo();
    return `<div class="sysmenu">
      <button data-act="resume">계속하기 <small>Esc</small></button>
      <button data-act="save">저장하기</button>
      <button data-act="load" ${info ? '' : 'disabled'}>불러오기${info ? `<small>${esc(info)}</small>` : '<small>저장 없음</small>'}</button>
      <button data-act="settings">설정</button>
      <button data-act="title">타이틀로 나가기</button>
      <button data-act="quit" class="danger">게임 종료</button>
      <p class="dim">진행은 지역 이동·연성·보스 처치·침대에서 자동 저장됩니다.</p></div>`;
  }

  // 시네마틱: shots = [{ bg, sprites:[{src,x,y,s,anim}], lines:[...], dur }]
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
      setTimeout(() => { el.classList.remove('show', 'out'); el.innerHTML = ''; this.mode = null; onDone && onDone(); }, 600);
    };
    const next = () => {
      if (i >= shots.length) return finish();
      const sh = shots[i++];
      const spr = (sh.sprites || []).map((p) => `<img class="spr ${p.anim || ''}" src="${p.src}" style="left:${p.x}%;top:${p.y}%;--s:${p.s || 6};animation-delay:${p.delay || 0}s">`).join('');
      const lines = sh.lines.map((t, k) => `<p style="animation-delay:${0.4 + k * 1.1}s">${esc(t)}</p>`).join('');
      el.innerHTML = `<div class="shot ${sh.fx || ''}" style="${sh.bg ? `--bg:url(${sh.bg})` : ''}">${spr}<div class="cap">${lines}</div></div>
        <div class="bars"></div><div class="skip">Space 다음 · Esc 건너뛰기</div>`;
      timer = setTimeout(next, sh.dur || 4200);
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
      <label><input type="checkbox" ${st.shake ? 'checked' : ''} data-set="shake"> 화면 흔들림</label>
      <label><input type="checkbox" ${st.dmgNumbers ? 'checked' : ''} data-set="dmgNumbers"> 피해 숫자 표시</label>
      <label><input type="checkbox" ${st.keyHints ? 'checked' : ''} data-set="keyHints"> 키 안내 표시</label>
      <div class="row"><button data-act="save">지금 저장</button><button data-act="title">타이틀로</button></div>
      <p class="dim">조작(메이플식): 방향키 이동 · Ctrl 공격 · A/S/D/F 스킬 · Del 물약 · Space 대화/상호작용 · I 가방 · E 장비·프로필 · K 스킬 · B 도감 · Esc 메뉴. 출입구는 밟으면 이동</p>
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
    const pot = [0, 1, 2]
      .map((i) => (this.pot[i] ? `<button class="potslot full" data-unpot="${i}">${icon(this.pot[i])}<small>${esc(ITEMS[this.pot[i]].name)}</small></button>` : '<div class="potslot"><small>비어 있음</small></div>'))
      .join('<span class="plus">+</span>');
    const hints = RECIPES.filter((r) => (s.recipes[r.id] || 0) >= 1)
      .map((r) => `<button class="mini" data-fill="${r.id}" title="재료 자동 채우기">${esc(ITEMS[r.id].name)}</button>`)
      .join('');
    return `<div class="cauldron"><div class="pot-row">${pot}<button class="brew" data-brew ${this.pot.length >= 2 ? '' : 'disabled'}>연성!</button></div>
      <p class="dim">재료를 2~3개 골라 솥에 넣으세요. 모르는 조합도 실험할 수 있어요. 실패하면 찌꺼기가 나옵니다.</p>
      ${hints ? `<div class="known"><small>아는 조합</small> ${hints}</div>` : ''}
      <div class="grid">${list || '<p class="empty">넣을 재료가 없다.</p>'}</div></div>`;
  }

  shopView() {
    const s = this.state;
    if (this.shopTab === 'buy')
      return `<div class="grid">${SHOP.map((id) => `<div class="card">${icon(id)}<div><b>${esc(ITEMS[id].name)}</b> <i>${ITEMS[id].price} G</i><p>${esc(ITEMS[id].desc)}</p>
        <button class="mini" data-buy="${id}" ${s.gold >= ITEMS[id].price ? '' : 'disabled'}>사기</button></div></div>`).join('')}</div>`;
    const ids = Object.keys(s.inv).filter((k) => s.inv[k] > 0 && ITEMS[k].kind !== 'key');
    if (!ids.length) return '<p class="empty">팔 물건이 없다.</p>';
    return `<div class="grid">${ids.map((id) => `<div class="card">${icon(id)}<div><b>${esc(ITEMS[id].name)}</b> <i>×${s.inv[id]}</i><p>${Math.max(1, Math.floor(ITEMS[id].price / 2))} G에 판매</p>
      <button class="mini" data-sell="${id}">팔기</button></div></div>`).join('')}</div>`;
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
    if (d.tab) { this.tab = d.tab; this.pickSkill = null; }
    else if (d.shoptab) this.shopTab = d.shoptab;
    else if (d.use) this.g.useItem(d.use);
    else if (d.quick) this.state.quick = d.quick;
    else if (d.unequip) this.g.unequip(d.unequip);
    else if (d.skill) this.pickSkill = this.pickSkill === d.skill ? null : d.skill;
    else if (d.assign !== undefined && d.assign !== '') {
      if (this.pickSkill) { this.g.assignSlot(+d.assign, this.pickSkill); this.pickSkill = null; }
      else this.g.assignSlot(+d.assign, null);
    } else if (d.pot) { if (this.pot.length < 3) this.pot.push(d.pot); }
    else if (d.unpot !== undefined) this.pot.splice(+d.unpot, 1);
    else if (d.fill) this.fillRecipe(d.fill);
    else if ('brew' in d) { this.g.brew(this.pot); this.pot = []; }
    else if (d.buy) this.g.buy(d.buy);
    else if (d.sell) this.g.sell(d.sell);
    else if (d.act === 'save') this.g.saveNow();
    else if (d.act === 'title') { this.close(); this.g.toTitle(); return; }
    else if (d.act === 'resume') return this.close();
    else if (d.act === 'settings') this.tab = 'settings';
    else if (d.act === 'load') { this.close(); this.g.loadGame(); return; }
    else if (d.act === 'quit') { this.close(); this.g.quitGame(); return; }
    if (this.mode) this.render();
  }

  fillRecipe(id) {
    const r = RECIPES.find((x) => x.id === id);
    const lv = this.state.recipes[id] || 0;
    const shown = lv >= 2 ? r.in : r.in.slice(0, 1);
    const need = {};
    for (const m of shown) need[m] = (need[m] || 0) + 1;
    for (const [m, n] of Object.entries(need))
      if ((this.state.inv[m] || 0) < n) return this.toast(`${ITEMS[m].name}이(가) 부족하다`, '#f5b7b1');
    this.pot = [...shown];
    if (lv < 2) this.toast('나머지 재료는 직접 찾아보자', '#fff3a0');
  }

  // ---------- 타이틀 / 엔딩 ----------
  title(hasSave, onNew, onLoad) {
    this.mode = 'title';
    const el = $('#title');
    el.innerHTML = `<div class="title-box"><h1>솥의 견습생</h1><p class="sub">CAULDRON APPRENTICE</p>
      <button data-t="new">새로 시작</button>${hasSave ? '<button data-t="load">이어하기</button>' : ''}
      <p class="dim">방향키 이동 · Ctrl 공격 · A S D F 스킬 · Space 대화 · 마우스로 UI</p><p class="tiny">프로토타입 v0.1 · 이펙트 pixelfx (MIT)</p></div>`;
    el.classList.add('show');
    el.onclick = (e) => {
      const b = e.target.closest('[data-t]');
      if (!b) return;
      el.classList.remove('show');
      this.mode = null;
      b.dataset.t === 'new' ? onNew() : onLoad();
    };
  }
  ending(s, onContinue) {
    this.mode = 'end';
    const el = $('#title');
    const m = Math.floor(s.playTime / 60);
    const known = RECIPES.filter((r) => (s.recipes[r.id] || 0) >= 2).length;
    el.innerHTML = `<div class="title-box"><h1>마법서 완성</h1><p class="sub">세 군주가 정화되었다</p>
      <p>뭉치가 처음으로 조용히 웃었다. "다음 대륙에도 마계의 문이 열려 있대, 꼬마 연금술사."</p>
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
  setMinimap(grid, show) {
    const cv = $('#minimap');
    cv.style.display = show ? 'block' : 'none';
    if (!show) { this.mini = null; return; }
    const w = grid[0].length, h = grid.length, k = 3;
    cv.width = w * k; cv.height = h * k;
    const base = document.createElement('canvas');
    base.width = cv.width; base.height = cv.height;
    const c = base.getContext('2d');
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const ch = grid[y][x];
        c.fillStyle = ch === '#' || ch === 'h' ? 'rgba(0,0,0,0)' : ch === '~' ? '#2e86c1aa' : '#ffffff30';
        c.fillRect(x * k, y * k, k, k);
      }
    this.mini = { base, k, ctx: cv.getContext('2d') };
  }
  drawMinimap(px, py, marks) {
    const m = this.mini;
    if (!m) return;
    m.ctx.clearRect(0, 0, m.base.width, m.base.height);
    m.ctx.drawImage(m.base, 0, 0);
    for (const [x, y, col] of marks) { m.ctx.fillStyle = col; m.ctx.fillRect(x * m.k - 1, y * m.k - 1, 3, 3); }
    m.ctx.fillStyle = '#2ad4c0';
    m.ctx.fillRect(px * m.k - 1, py * m.k - 1, 4, 4);
  }
}
