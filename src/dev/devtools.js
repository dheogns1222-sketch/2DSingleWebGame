/* global __VERSION__ */
// 개발 빌드 전용 도구(npm run build:dev · 테스트 exe · npm run dev). 출시 빌드에는 포함되지 않는다.
// ` (백틱) 키: 명령 창 열기/닫기 · F2: 상태 오버레이 켜기/끄기
import { MAPS, ITEMS, ENEMIES, MAX_LV } from '../data.js';
import { stats, newState, maxSlots } from '../state.js';
import { setSeed, getSeed, rngCalls } from '../sim/rng.js';
import { devLogs, devWatch, devClear } from '../devhook.js';
import { playerAt, BOSS_LV, bossTTK } from '../sim/balance.js';
import { QUERIES, QUERY_NAMES, runQuery, toText, fights } from '../sim/logQueries.js';
import { SKILLS } from '../data/skills.js';
import { MAX_TIER, TIER_NAME, effTier } from '../sim/skillTier.js';
import { BRANCHES, TIER_LV } from '../data/skillTree.js';

const dev = { god: false, overlay: true };
const scene = () => window.GAME && window.GAME.scene.getScene('World');

const CSS = `
#devbar{position:fixed;left:50%;top:8px;transform:translateX(-50%);z-index:9999;display:none;width:min(760px,96vw);font:12px/1.4 Galmuri11,monospace;background:#0b0a12ee;border:1px solid #5c4b8a;color:#e8e3ff;padding:6px}
#devbar input{width:100%;box-sizing:border-box;background:#15122a;color:#fff;border:1px solid #3a2f5c;padding:4px 6px;font:inherit}
#devbar pre{margin:4px 0 0;max-height:60vh;overflow:auto;white-space:pre;color:#b9b0e6}
#devov{position:fixed;right:8px;bottom:64px;z-index:9998;font:11px/1.35 Galmuri11,monospace;background:#0b0a12cc;border:1px solid #3a2f5c;color:#d8d2ff;padding:6px 8px;white-space:pre;pointer-events:none;max-width:44vw}
#devtag{position:fixed;left:8px;bottom:4px;z-index:9998;font:10px Galmuri11,monospace;color:#ff7ab6;pointer-events:none}`;

const HELP = `명령: help · stage <boss1~4·lt1~3>(보스 스테이지 바로) · seed [n] · go <맵> [표식] · boss · lv <n> · give <아이템> [개수] · gold <n> · tier <스킬> <0~3> · reward(레벨 보상 받기) · heal · god · ov · log(플레이 로그 내보내기) · logclear · q <쿼리|list> [전투번호](현재 로그 분석, docs/balance/log-queries.md) · new(새 게임, 개발용 저장 공간)
맵: ${Object.keys(MAPS).join(' ')}`;

// stage: 보스 스테이지 바로 플레이(권장 레벨·대표 장비/스킬·선행 진행 플래그를 맞춘 뒤 보스방 앞으로)
const STAGES = ['lt1', 'boss1', 'lt2', 'boss2', 'lt3', 'boss3', 'boss4'];
const STAGE_MAP = { lt1: 'd1', boss1: 'd1b', lt2: 'd2', boss2: 'd2b', lt3: 'd3', boss3: 'd3b', boss4: 'distillery' };
const STAGE_ALIAS = { '1': 'boss1', '2': 'boss2', '3': 'boss3', '4': 'boss4', spore: 'boss1', golem: 'boss2', priest: 'boss3', final: 'boss4' };
function setupStage(S, id) {
  const s = S.state, i = STAGES.indexOf(id), lv = BOSS_LV[id] || 1;
  const p = playerAt(lv); // 시뮬레이터가 가정하는 그 레벨의 대표 빌드(장비·강화·스킬)
  Object.assign(s, { lv, exp: 0, equip: { ...p.equip }, equipLv: { ...p.equipLv }, skills: [...p.skills], skillLv: { ...(p.skillLv || {}) }, treePaid: { ...(p.treePaid || {}) } });
  // 슬롯: 레벨이 연 칸 수만큼 강화가 높은 액티브 스킬부터 채운다
  const act = s.skills.filter((k) => SKILLS[k] && SKILLS[k].type !== 'passive' && k !== 'recall').sort((x, y) => (s.skillLv[y] || 1) - (s.skillLv[x] || 1));
  s.slots = Array.from({ length: 6 }, (_, k) => (k < maxSlots(s) ? act[k] || null : null));
  for (const b of STAGES.slice(0, i)) s.flags[b] = true;          // 앞선 보스는 처치
  delete s.flags[id]; delete s.flags['intro_' + id];                // 대상 보스는 살아 있고 등장 연출도 다시
  for (const b of STAGES.slice(0, i + 1)) s.flags['puzzle_' + STAGE_MAP[b]] = true; // 그 층까지 퍼즐 해결(봉인 해제)
  if (i >= STAGES.indexOf('lt3')) s.flags.puzzle_cathedral = true;  // 성당 횃불
  s.story = s.story || {};
  s.story.stage = ['boss1', 'boss2', 'boss3'].filter((b) => s.flags[b]).length;
  s.inv.hp_potion2 = Math.max(s.inv.hp_potion2 || 0, 5); s.inv.mp_potion2 = Math.max(s.inv.mp_potion2 || 0, 5);
  const st = stats(s); s.hp = st.hp; s.mp = st.mp;
}

const n_path = (br, id) => (br.nodes.find((n) => n.id === id) || {}).path;

const SEED_MAP = { forest: 'd1b', d1: 'd1b', d1b: 'd1b', volcano: 'd2b', d2: 'd2b', d2b: 'd2b', cathedral: 'd3b', d3: 'd3b', d3b: 'd3b', distillery: 'distillery', town: 'd1b' };

function placeAt(S, ch) {
  for (let y = 0; y < S.grid.length; y++) {
    const x = S.grid[y].indexOf(ch);
    if (x >= 0) { S.player.setPosition(x * 16 + 8, (y + 2) * 16 + 8); return true; }
  }
  return false;
}

/** 개발 진입(go·stage): 튜토리얼 안내를 닫는다(방향키 입력 전까지 남아 보스 HP바·머리를 가렸다) */
function skipTut(S) { if (S.tut) { S.tut = null; S.ui?.tip(null); } }

function run(line) {
  const S = scene();
  const [cmd, ...a] = line.trim().split(/\s+/);
  if (!cmd || cmd === 'help') return HELP;
  if (cmd === 'seed') return a[0] ? `시드 ${setSeed(+a[0])} (같은 조작 = 같은 드롭)` : `시드 ${getSeed()} · 사용 ${rngCalls()}회`;
  if (cmd === 'ov') { dev.overlay = !dev.overlay; return '오버레이 ' + (dev.overlay ? '켬' : '끔'); }
  if (cmd === 'new' && S) { const t = document.getElementById('title'); if (t) t.classList.remove('show'); if (S.ui) S.ui.mode = null; S.startGame(newState(), true); return '새 게임(개발용 저장 공간)'; }
  if (!S || !S.state) return '게임을 시작한 뒤 쓸 수 있습니다';
  const s = S.state;
  switch (cmd) {
    case 'go': {
      if (!MAPS[a[0]]) return '없는 맵: ' + a[0];
      skipTut(S);
      S.enterMap(a[0], a[1] || 'P');
      return `${a[0]} 이동`;
    }
    case 'stage': {
      const id = STAGE_ALIAS[a[0]] || a[0];
      if (!STAGE_MAP[id]) return '사용: stage <boss1|boss2|boss3|boss4|lt1|lt2|lt3> (1~4·priest 등 별칭 가능)';
      setupStage(S, id);
      skipTut(S);
      S.enterMap(STAGE_MAP[id], 'P');
      placeAt(scene(), 'K');
      // 맵 진입 컷신·대화가 끝나면 플레이어를 입구로 돌려놓는 흐름이 있어, 컷신이 끝난 뒤 한 번 더 보스방 앞으로(최대 15초 대기)
      { const t0 = Date.now(), map = STAGE_MAP[id]; const iv = setInterval(() => { const W = scene(); if (!W || W.mapId !== map || Date.now() - t0 > 15000) return clearInterval(iv); if (!W.cutscene && !W.ui.mode) { placeAt(W, 'K'); clearInterval(iv); } }, 250); }
      return `${id} 스테이지: Lv${S.state.lv} 대표 빌드 · 앞선 진행 완료 · 보스방 앞 (명령 없이 싸우면 log로 실측)`;
    }
    case 'boss': {
      const id = SEED_MAP[S.mapId] || 'd1b';
      if (S.mapId !== id) S.enterMap(id, 'P');
      return placeAt(scene(), 'K') ? `${id} 보스 앞` : `${id}: 보스 표식(K) 없음`;
    }
    case 'lv': {
      const n = Math.max(1, Math.min(MAX_LV, +a[0] || 1));
      s.lv = n; s.exp = 0; const st = stats(s); s.hp = st.hp; s.mp = st.mp;
      return `Lv${n} (포인트는 레벨 기준 재계산)`;
    }
    case 'give': {
      if (!ITEMS[a[0]]) return '없는 아이템: ' + a[0];
      s.inv[a[0]] = (s.inv[a[0]] || 0) + (+a[1] || 1);
      return `${ITEMS[a[0]].name} +${+a[1] || 1}`;
    }
    case 'skillset': {
      // 계열 고정 세트: 현재 레벨에서 열린 그 계열 노드를 모두 배워 강화 Lv를 맞추고 슬롯 앞자리에 둔다(실측용)
      const br = BRANCHES[a[0]], L = Math.max(1, Math.min(5, +a[1] || 5));
      if (!br) return '사용: skillset <' + Object.keys(BRANCHES).join('|') + '> [강화 1~5] (예: skillset fire 5)';
      const ids = br.nodes.filter((n) => br.kind !== 'element' || s.lv >= TIER_LV[n.tier - 1]).map((n) => n.id).filter((k) => SKILLS[k]);
      s.skillLv = s.skillLv || {};
      for (const k of ids) { if (!s.skills.includes(k)) s.skills.push(k); s.skillLv[k] = L; if (n_path(br, k) !== 'root') (s.treePaid ||= {})[k] = true; }
      const act = ids.filter((k) => SKILLS[k].type !== 'passive');
      const rest = s.slots.filter((k) => k && !act.includes(k));
      s.slots = Array.from({ length: 6 }, (_, i) => (i < maxSlots(s) ? [...act, ...rest][i] || null : null));
      return `${br.name} 계열 ${ids.length}개 강화 Lv${L} 고정 · 슬롯 앞자리: ${act.map((k) => SKILLS[k].name).join(', ')}`;
    }
    case 'tier': {
      const id = a[0], t = Math.max(0, Math.min(MAX_TIER, +a[1] || 0));
      if (!SKILLS[id]) return '없는 스킬: ' + id;
      if (!s.skills.includes(id)) return '배우지 않은 스킬: ' + id;
      (s.skillTier ||= {})[id] = t; if (!t) delete s.skillTier[id];
      return `${SKILLS[id].name} 티어 ${TIER_NAME[t] || 0} (적용 ${TIER_NAME[effTier(s, id)] || 0} — 강화 단계가 낮으면 잠듦)`;
    }
    case 'reward': { const n = Object.keys(s.lvRewards || {}).length; S.levelRewards(); return `레벨 보상 ${Object.keys(s.lvRewards || {}).length - n}건 지급`; }
    case 'gold': s.gold = Math.max(0, +a[0] || 0); return `골드 ${s.gold}`;
    case 'heal': { const st = stats(s); s.hp = st.hp; s.mp = st.mp; return '회복'; }
    case 'log': {
      const data = { version: __VERSION__, seed: getSeed(), exported: new Date().toISOString(), events: devLogs() };
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
      a.download = `playlog_v${__VERSION__}_${Date.now()}.json`; a.click();
      return `플레이 로그 ${data.events.length}건 내보냄 → node tools/calibrate.mjs <파일>`;
    }
    case 'logclear': devClear(); return '로그 비움';
    case 'q': {
      // 플레이 로그 쿼리(src/sim/logQueries.js — 분석서·이름표와 같은 함수). 두 번째 인자 = 보스전 번호(fights 순서, 0부터)
      const ev = devLogs();
      if (!a[0] || a[0] === 'list') return '쿼리: ' + QUERY_NAMES.map((n) => n + ' — ' + QUERIES[n].def).join('\n') + '\n보스전 ' + (fights(ev).map((f, i) => `#${i} ${f.boss} ${f.end} ${Math.round(f.sec)}초`).join(' · ') || '없음') + ` · 이벤트 ${ev.length}건`;
      const name = a[0].toUpperCase().startsWith('Q_') ? a[0].toUpperCase() : 'Q_' + a[0].toUpperCase();
      if (!QUERIES[name]) return '없는 쿼리: ' + a[0] + ' (q list)';
      return toText(runQuery(name, ev, { fight: a[1] != null ? +a[1] : undefined, sim: (id) => (BOSS_LV[id] ? bossTTK(id) : null) }));
    }
    case 'god': dev.god = !dev.god; return '무적 ' + (dev.god ? '켬' : '끔');
    default: return '모르는 명령. help';
  }
}

function overlayText() {
  const S = scene();
  const L = [`시드 ${getSeed()} · 난수 ${rngCalls()}회${dev.god ? ' · 무적' : ''}`];
  if (S && S.state && S.player) {
    const s = S.state, st = stats(s);
    const tx = Math.floor(S.player.x / 16), ty = Math.floor(S.player.y / 16);
    L.push(`${S.mapId} (${tx},${ty}) · Lv${s.lv} exp ${s.exp} · 골드 ${s.gold}`);
    L.push(`공 ${st.atk} 방 ${st.def} 체 ${s.hp}/${st.hp} 마 ${Math.round(s.mp)}/${st.mp} 속 ${st.spd}`);
    const eq = Object.entries(s.equip || {}).filter(([, id]) => id).map(([k, id]) => `${k}:${id}+${(s.equipLv || {})[id] || 0}`);
    if (eq.length) L.push('장비 ' + eq.join(' '));
    const es = S.enemies ? S.enemies.getChildren().filter((e) => e.active) : [];
    const near = es.map((e) => ({ e, d: Math.hypot(e.x - S.player.x, e.y - S.player.y) })).sort((p, q) => p.d - q.d).slice(0, 3);
    L.push(`적 ${es.length}` + near.map(({ e, d }) => ` | ${e.type || e.bossId || (e.def && e.def.name) || '보스'}${e.elite ? '★' : ''} ${e.ai ? e.ai.state : '-'} ${Math.round(d / 16)}칸 hp${Math.round(e.hp)}`).join(''));
  }
  const logs = devLogs(true).filter((g) => g.kind === 'drop' || g.kind === 'forget' || g.kind === 'fish').slice(-6).map((g) => g.kind === 'drop' ? `드롭 ${g.mob}→${g.item} p${(+g.p).toFixed(2)} r${g.r.toFixed(2)} ${g.hit ? '성공' : '실패'}`
    : g.kind === 'forget' ? `망각재료 ${g.region} p${(+g.p).toFixed(2)} r${g.r.toFixed(2)} ${g.hit ? '성공' : '실패'}`
    : g.kind === 'fish' ? `낚시 ${g.lake ? '호수' : '일반'} q${(+g.quality).toFixed(2)} roll${g.roll.toFixed(2)}` : g.kind);
  if (logs.length) L.push('— 최근 판정', ...logs);
  return L.join('\n');
}

export function install() {
  const seedQ = new URLSearchParams(location.search).get('seed');
  if (seedQ) setSeed(+seedQ);
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const bar = document.createElement('div'); bar.id = 'devbar';
  bar.innerHTML = '<input placeholder="개발 명령 (help)" spellcheck="false"><pre></pre>';
  const ov = document.createElement('div'); ov.id = 'devov';
  const tag = document.createElement('div'); tag.id = 'devtag'; tag.textContent = 'DEV BUILD · ` 명령 · F2 오버레이';
  document.body.append(bar, ov, tag);
  const input = bar.querySelector('input'), out = bar.querySelector('pre');
  out.textContent = HELP;
  const toggle = (on) => { bar.style.display = on ? 'block' : 'none'; if (on) setTimeout(() => input.focus(), 0); else input.blur(); };
  window.addEventListener('keydown', (ev) => {
    if (ev.key === '`') { ev.preventDefault(); ev.stopImmediatePropagation(); toggle(bar.style.display !== 'block'); }
    else if (ev.key === 'F2') { ev.preventDefault(); dev.overlay = !dev.overlay; }
  }, { capture: true });
  // 입력 중 키가 게임 조작으로 새지 않게
  input.addEventListener('keydown', (ev) => {
    ev.stopPropagation();
    if (ev.key === 'Enter') { out.textContent = '> ' + input.value + '\n' + run(input.value) + '\n\n' + out.textContent; input.value = ''; }
    if (ev.key === 'Escape') toggle(false);
  });
  input.addEventListener('keyup', (ev) => ev.stopPropagation());
  // 무적: 씬의 피격 함수를 감싼다(게임 시작 후 한 번)
  const hook = setInterval(() => {
    const S = scene();
    if (!S || !S.hurtPlayer || S.__devHooked) return;
    const orig = S.hurtPlayer;
    S.hurtPlayer = function (...args) { if (dev.god) return; return orig.apply(this, args); };
    S.__devHooked = true; clearInterval(hook);
  }, 300);
  setInterval(() => { ov.style.display = dev.overlay ? 'block' : 'none'; if (dev.overlay) ov.textContent = overlayText(); }, 250);
  setInterval(() => { const S = scene(); if (S && S.state) devWatch(S.state, stats(S.state)); }, 100); // 플레이 로그 감시: 버프 끝·자연 회복 잔차·최대치 표본(src/devhook.js)
  window.__dev = { run, dev, ENEMIES, logs: devLogs };
  window.__newState = newState; // 자동 점검 스크립트용(개발 빌드만)
}
