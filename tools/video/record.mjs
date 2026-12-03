// 발표 영상 원본 캡처: node tools/video/record.mjs [intro|skill|boss|puzzle|stills]...
import { open, ev, sleep, close, ROOT } from './lib.mjs';
import fs from 'node:fs';
import path from 'node:path';
const MEDIA = path.join(ROOT, 'docs/presentation/v2/media');
const RAW = path.join(ROOT, 'tools/video/_raw');
fs.mkdirSync(MEDIA, { recursive: true });
const shot = (page, n) => page.screenshot({ path: path.join(MEDIA, `still_${n}.png`) });

async function newGame(o, { skipIntro = true } = {}) {
  await o.page.click('#title button[data-t="new"]');
  if (!skipIntro) return;
  await sleep(1200); await o.page.keyboard.press('Escape');
  await o.page.waitForFunction(`(()=>{const g=Object.values(window).find(v=>v&&v.scene&&v.scene.keys);return !!g.scene.keys.World.player})()`, null, { timeout: 15000 });
  await sleep(800);
  await ev(o.page, `W.tut=null;W.ui.tip(null);const s=W.state;s.lv=25;`);
  // 무적 유지: 체력·마력 주기적 보충
  await o.page.evaluate(`setInterval(()=>{const g=Object.values(window).find(v=>v&&v.scene&&v.scene.keys);const W=g.scene.keys.World;const m=[...document.body.innerText.matchAll(/([0-9]+) [/] ([0-9]+)/g)];if(W.state&&m.length>1){W.state.hp=+m[0][2];W.state.mp=+m[1][2]}},200)`);
}
// 열린 대화창(맵 진입 시 뜨는 뭉치 말풍선)을 Space로 닫는다 — 안 닫으면 게임이 일시정지
const dismiss = async (page) => { for (let i = 0; i < 14; i++) { const m = await ev(page, 'return W.ui.mode'); if (!m) return; await page.keyboard.press('Space'); await sleep(450); } };
const done = async (o, out) => { mk(o, 'end'); fs.writeFileSync(path.join(RAW, 'marks_' + o.name + '.json'), JSON.stringify(marks)); const p = await close(o); if (p) fs.copyFileSync(p, path.join(RAW, out)); console.log('->', out); };
const marks = {};
const mk = (o, k) => { marks[o.name + '.' + k] = +((Date.now() - o.t0) / 1000).toFixed(2); };
const run = process.argv.slice(2);
const want = (n) => !run.length || run.includes(n);

if (want('intro')) {
  const o = await open('intro');
  await sleep(1500); await shot(o.page, 'title');
  await newGame(o, { skipIntro: false }); mk(o, 'start');
  await sleep(2500); await shot(o.page, 'cinematic');
  for (let i = 0; i < 5; i++) { await sleep(1700); await o.page.keyboard.press('Space'); }
  await sleep(2200);
  await done(o, 'intro.webm');
}

if (want('skill')) {
  const o = await open('skill'); const { page } = o;
  await newGame(o);
  await ev(page, `W.enterMap('forest','P');W.tut=null;W.ui.tip(null)`);
  await sleep(800); await dismiss(page);
  await shot(page, 'forest');
  await ev(page, 'W.cameras.main.setZoom(1.5)');
  mk(o, 'start'); await sleep(1200);
  const mobs = `const ts=['slime','wolf','toad','bat','slime','wolf'];ts.forEach((t,i)=>{const a=i/ts.length*6.283;W.spawnEnemy(W.player.x+Math.cos(a)*(70+(i%2)*30),W.player.y+Math.sin(a)*(60+(i%2)*25),t)});W.enemies.getChildren().forEach(e=>{e.hp=e.maxHp=99999})`;
  await ev(page, mobs); await sleep(900);
  const seq = [['ember', 3], ['frost', 4], ['brazier', 4], ['meteor', 5], ['lava', 5], ['chain', 5], ['frost', 5], ['ember', 5]];
  let n = 0;
  for (const [id, lv] of seq) {
    await page.evaluate(`window.__dbgSkill('${id}',${lv})`);
    await sleep(900);
    if (lv === 5 && !n++) { await sleep(300); await shot(page, 'skill_lv5'); }
    if (n === 2) { await ev(page, mobs); n++; }
    await sleep(500);
  }
  await sleep(800);
  await done(o, 'skill.webm');
}

if (want('boss')) {
  const o = await open('boss'); const { page } = o;
  await newGame(o);
  await ev(page, `W.state.flags.puzzle_d2=true;W.enterMap('d2','P');W.tut=null;W.ui.tip(null)`);
  await sleep(800); await dismiss(page);
  mk(o, 'start'); await sleep(800);
  await ev(page, 'W.player.setPosition(W.boss.x-190,W.boss.y)');
  await sleep(2000); await shot(page, 'boss_intro');
  await sleep(3000); // 레터박스 인트로 종료 대기
  await shot(page, 'boss');
  for (const [i, id] of ['ember', 'meteor', 'frost', 'lava', 'chain', 'ember', 'frost'].entries()) {
    await page.evaluate(`window.__dbgSkill('${id}',5)`);
    await sleep(1300);
    if (i === 3) await shot(page, 'boss_fight');
  }
  await done(o, 'boss.webm');
}

if (want('puzzle')) {
  const o = await open('puzzle'); const { page } = o;
  await newGame(o);
  await ev(page, `W.enterMap('d1','P');W.tut=null;W.ui.tip(null)`);
  await sleep(800); await dismiss(page);
  await ev(page, 'W.cameras.main.setZoom(2.2)');
  mk(o, 'start'); await sleep(1000);
  await ev(page, `W.player.setPosition(450,136)`);
  await page.keyboard.down('ArrowRight'); await sleep(900); await page.keyboard.up('ArrowRight');
  await sleep(700);
  const step = async (idx) => {
    await ev(page, `const f=W.puzzleParts[${idx}];W.player.setPosition(f.x,f.y+22)`);
    await sleep(700); await page.keyboard.press('Space'); await sleep(900);
  };
  await step(0); await step(1); await sleep(300);   // 틀린 순서 → 꺼짐
  await shot(page, 'puzzle_wrong');
  await sleep(500);
  await step(0); await step(2); await step(1);
  await sleep(300); await shot(page, 'puzzle');
  await sleep(1500);
  await ev(page, `const g=W.gates[0];`).catch(() => {});
  await done(o, 'puzzle.webm');
}

if (want('stills')) {
  const o = await open('stills', { record: false }); const { page } = o;
  await newGame(o);
  await sleep(600);
  await ev(page, `W.enterMap('town','P');W.tut=null;W.ui.tip(null)`); await sleep(1500); await dismiss(page);
  await ev(page, `const c=W.children.list.find(o=>o.texture&&o.texture.key==='cauldron_big');if(c)W.player.setPosition(c.x-20,c.y+75)`);
  await sleep(1200); await shot(page, 'town');
  await page.keyboard.press('j'); await sleep(800); await shot(page, 'quest');
  await page.keyboard.press('Escape'); await sleep(300);
  await close(o);
}
