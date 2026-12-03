// 솥의 견습생 v2.0 발표 덱 (5장) — pptxgenjs (HQ 툴체인)
const path = require('path');
const TC = 'F:\\AI Company HQ\\04_AGENTS_SKILLS\\_toolchain\\node\\node_modules';
const pptxgen = require(path.join(TC, 'pptxgenjs'));
const R = path.join(__dirname, '../../../..');
const QR = require(path.join(R, 'node_modules/qrcode'));
const A = (p) => path.join(R, p);
const MED = (n) => A('docs/presentation/v2/media/' + n);
const URL = 'https://cauldron-apprentice.onrender.com';
const OUT = A('docs/presentation/7조_NCAI_솥의 견습생_v2.pptx');
const F = 'Malgun Gothic';
const C = { bg: '0E1A2B', panel: '152A40', text: 'F2F4F8', dim: 'A9B8C9', teal: '2EC4B6', gold: 'E8C26A' };
const W = 13.333, H = 7.5;
const NOTES = require('./script.json').map((p) => p.say.join('\n'));

(async () => {
  const qr = await QR.toDataURL(URL, { margin: 1, width: 400 });
  const pres = new pptxgen(); pres.layout = 'LAYOUT_WIDE'; pres.title = '솥의 견습생 v2.0';
  pres.defineSlideMaster({ title: 'M', background: { color: C.bg }, objects: [
    { rect: { x: 0.2, y: 0.2, w: W - 0.4, h: H - 0.4, fill: { type: 'none' }, line: { color: C.gold, width: 0.75 } } },
    { text: { text: '솥의 견습생 · CAULDRON APPRENTICE · v2.0.0', options: { x: 0.45, y: H - 0.5, w: 6, h: 0.25, fontFace: F, fontSize: 9, color: '5E7590', margin: 0 } } } ],
    slideNumber: { x: W - 0.95, y: H - 0.5, w: 0.5, h: 0.25, fontFace: F, fontSize: 9, color: '5E7590', align: 'right' } });
  const t = (s, text, o) => s.addText(text, { fontFace: F, color: C.text, margin: 0, isTextBox: true, ...o });
  const box = (s, x, y, w, h, o = {}) => s.addShape(pres.shapes.RECTANGLE, { x, y, w, h, fill: { color: C.panel }, line: { color: C.gold, width: 0.5 }, ...o });
  const head = (s, label, title) => { t(s, label, { x: 0.5, y: 0.4, w: 8, h: 0.3, fontSize: 11, bold: true, color: C.teal, charSpacing: 3 }); t(s, title, { x: 0.5, y: 0.7, w: 9, h: 0.6, fontSize: 28, bold: true }); };

  // 1 표지
  { const s = pres.addSlide({ masterName: 'M' });
    s.addImage({ path: A('assets/varco_raw/cine/cine_intro_6.png'), x: 6.6, y: 0.45, w: 6.3, h: 3.52 });
    s.addShape(pres.shapes.RECTANGLE, { x: 6.6, y: 0.45, w: 6.3, h: 3.52, fill: { type: 'none' }, line: { color: C.gold, width: 1 } });
    t(s, 'NCAI · GAME PROJECT · 7조', { x: 0.5, y: 0.5, w: 6, h: 0.3, fontSize: 12, bold: true, color: C.teal, charSpacing: 3 });
    t(s, '솥의 견습생', { x: 0.5, y: 0.95, w: 6, h: 1.1, fontSize: 54, bold: true });
    t(s, 'CAULDRON APPRENTICE', { x: 0.5, y: 2.05, w: 6, h: 0.45, fontSize: 20, bold: true, color: C.gold, charSpacing: 4 });
    t(s, '말하는 솥이 기억을 되찾으면, 마을의 비밀이 끓어오른다', { x: 0.5, y: 2.75, w: 6, h: 0.4, fontSize: 15 });
    t(s, '견습 연금술사 리나와 말하는 솥 뭉치의 탑다운 액션 RPG', { x: 0.5, y: 3.15, w: 6, h: 0.35, fontSize: 12, color: C.dim });
    const rows = [['게임명', '솥의 견습생 (Cauldron Apprentice)'], ['플랫폼', '웹 브라우저 · PC 실행기'], ['장르', '탑다운 액션 RPG × 연금술'], ['플레이 시간', '약 2~3시간'], ['조작', '방향키 · Ctrl · A~H · Shift · Space'], ['엔진', 'Phaser 3 · HTML5']];
    t(s, 'GAME PROFILE', { x: 0.5, y: 3.75, w: 6, h: 0.3, fontSize: 11, bold: true, color: C.gold, charSpacing: 3 });
    rows.forEach(([k, v], i) => { const y = 4.1 + i * 0.36; box(s, 0.5, y, 6, 0.36, { line: { color: '2A4560', width: 0.5 } }); t(s, k, { x: 0.6, y, w: 1.4, h: 0.36, fontSize: 11, bold: true, color: C.teal, valign: 'middle' }); t(s, v, { x: 2.0, y, w: 4.4, h: 0.36, fontSize: 11, valign: 'middle' }); });
    s.addShape(pres.shapes.LINE, { x: 6.6, y: 4.3, w: 6.3, h: 0, line: { color: C.gold, width: 0.5 } });
    ['표지', '시놉시스 & 캐스트', '게임 소개 영상', '성장 · 전투 · 진행', 'THANK YOU'].forEach((a, i) => { const x = 6.6 + i * 1.27;
      t(s, '0' + (i + 1), { x, y: 4.4, w: 1.2, h: 0.4, fontSize: 18, bold: true, color: C.gold });
      t(s, a, { x, y: 4.82, w: 1.2, h: 0.5, fontSize: 9, color: C.dim, valign: 'top' }); });
    t(s, '보스 10종 · 마법 Lv5 각성 · 단서로 길을 여는 퀘스트 · 엔딩 2종', { x: 6.6, y: 5.7, w: 6.3, h: 0.35, fontSize: 12, color: C.teal });
    s.addNotes(NOTES[0]); }

  // 2 시놉시스 & 캐스트
  { const s = pres.addSlide({ masterName: 'M' }); head(s, 'SYNOPSIS & CAST', '시놉시스 & 캐스트');
    t(s, '스토리 「봉인의 그릇」 · 엔딩 2종', { x: 8.4, y: 0.45, w: 4.4, h: 0.3, fontSize: 10, color: C.dim, align: 'right' });
    s.addImage({ path: A('assets/varco_raw/cine/cine_intro_3.png'), x: 0.5, y: 1.45, w: 6.0, h: 3.35 });
    s.addShape(pres.shapes.RECTANGLE, { x: 0.5, y: 1.45, w: 6.0, h: 3.35, fill: { type: 'none' }, line: { color: C.gold, width: 0.75 } });
    t(s, 'PROLOGUE', { x: 6.9, y: 1.45, w: 6, h: 0.3, fontSize: 11, bold: true, color: C.gold, charSpacing: 3 });
    t(s, '스승이 남긴 낡은 솥이 말을 한다.\n그런데 이 솥, 뭔가 숨기고 있다.', { x: 6.9, y: 1.8, w: 5.9, h: 0.9, fontSize: 18, bold: true, lineSpacingMultiple: 1.15 });
    t(s, '숲이 썩고, 화산이 들끓고, 성당의 종이 멈췄다.\n세 군주를 쓰러뜨릴 때마다 뭉치의 기억이 돌아온다.\n그 기억 끝에는 아무도 말하지 않은 진실이 있다.', { x: 6.9, y: 2.8, w: 5.9, h: 1.0, fontSize: 12.5, color: C.dim, lineSpacingMultiple: 1.25 });
    box(s, 6.9, 3.95, 5.9, 0.85);
    t(s, [{ text: 'CORE CONCEPT   ', options: { bold: true, color: C.teal } }, { text: '솥의 숨 · 심장 · 눈을 되찾는 모험. 끝에서 재봉인할지, 정화할지 고른다.' }], { x: 7.1, y: 4.0, w: 5.5, h: 0.75, fontSize: 12.5, valign: 'middle' });
    const cast = [['por_lina_idle', '리나', '마지막 견습생'], ['por_munchi_idle', '뭉치', '말하는 솥'], ['por_elder', '오르반', '마을 장로'], ['por_smith', '브론', '대장장이'], ['por_fiona', '피오나', '상인'], ['por_mia', '미아', '마을 꼬마'], ['boss1', '???', '숲의 군주'], ['boss2', '???', '화산의 군주'], ['boss3', '???', '성당의 군주']];
    cast.forEach(([img, n, r], i) => { const x = 0.5 + i * 1.375, y = 5.0; box(s, x, y, 1.25, 1.8);
      s.addImage({ path: A('assets/sprites/' + img + '.png'), x: x + 0.2, y: y + 0.1, w: 0.85, h: 0.85, sizing: { type: 'contain', w: 0.85, h: 0.85 } });
      if (i >= 6) s.addShape(pres.shapes.RECTANGLE, { x: x + 0.2, y: y + 0.1, w: 0.85, h: 0.85, fill: { color: '000000', transparency: 35 }, line: { type: 'none' } });
      t(s, n, { x, y: y + 1.05, w: 1.25, h: 0.35, fontSize: 13, bold: true, align: 'center', color: i >= 6 ? C.gold : C.text });
      t(s, r, { x, y: y + 1.4, w: 1.25, h: 0.3, fontSize: 9.5, align: 'center', color: C.dim }); });
    s.addNotes(NOTES[1]); }

  // 3 영상
  { const s = pres.addSlide({ masterName: 'M' }); head(s, 'GAMEPLAY VIDEO', '게임 소개 영상 (48초)');
    s.addMedia({ type: 'video', path: MED('gameplay.mp4'), cover: 'data:image/png;base64,' + require('fs').readFileSync(MED('still_title.png')).toString('base64'), x: 0.5, y: 1.45, w: 8.6, h: 4.84 });
    t(s, '▶ 클릭하면 재생', { x: 0.5, y: 6.38, w: 8.6, h: 0.3, fontSize: 10, color: C.dim });
    const seg = [['00:00', '인트로', '검은 증류와 말하는 솥 뭉치의 첫 대사'], ['00:12', '마법 Lv5 각성', '마법진 · 히트스톱 · 화면 플래시'], ['00:24', '보스 조우', '등장 연출, 모든 공격은 예고된다'], ['00:36', '퍼즐', '단서를 모아 봉인된 길을 연다']];
    seg.forEach(([tm, h, d], i) => { const y = 1.45 + i * 1.0; box(s, 9.4, y, 3.45, 0.88);
      t(s, [{ text: tm + '  ', options: { color: C.gold, bold: true } }, { text: h, options: { bold: true } }], { x: 9.55, y: y + 0.08, w: 3.2, h: 0.35, fontSize: 13 });
      t(s, d, { x: 9.55, y: y + 0.45, w: 3.2, h: 0.35, fontSize: 10.5, color: C.dim }); });
    t(s, 'HUD  리나 초상화(표정 4종) · 미니맵 ★ 목표 · 퀘스트 추적기 · 스킬 슬롯 A~H', { x: 9.4, y: 5.5, w: 3.45, h: 0.8, fontSize: 10, color: C.teal, valign: 'top' });
    s.addNotes(NOTES[2]); }

  // 4 성장·전투·진행
  { const s = pres.addSlide({ masterName: 'M' }); head(s, 'GROWTH · COMBAT · PROGRESSION', '성장 · 전투 · 진행');
    t(s, '마법 Lv1 → Lv5 각성', { x: 0.5, y: 1.4, w: 6, h: 0.3, fontSize: 13, bold: true, color: C.gold });
    [['still_forest', 'Lv1 기본 마법'], ['still_boss_fight', 'Lv3 형태 변화'], ['still_skill_lv5', 'Lv5 각성']].forEach(([im, l], i) => { const x = 0.5 + i * 2.05;
      s.addImage({ path: MED(im + '.png'), x, y: 1.75, w: 1.95, h: 1.1 }); t(s, l, { x, y: 2.9, w: 1.95, h: 0.28, fontSize: 10, align: 'center', color: i == 2 ? C.teal : C.dim }); });
    t(s, '스킬 14종 · 마법 포인트 · Shift 순간이동(무적 0.2초)', { x: 0.5, y: 3.25, w: 6.1, h: 0.3, fontSize: 11 });
    t(s, '보스 10종: 필드 4 · 부하 3 · 군주 3 + 최종', { x: 6.9, y: 1.4, w: 6, h: 0.3, fontSize: 13, bold: true, color: C.gold });
    [['boss1', '포자 군주', '소환 · 독'], ['boss2', '용암 골렘', '돌진 · 충격파'], ['boss3', '그림자 사제', '링 · 순간이동'], ['boss_distill_final', '검은 증류체', '최종 · 3페이즈']].forEach(([im, n, d], i) => { const x = 6.9 + i * 1.5; box(s, x, 1.75, 1.4, 1.8);
      s.addImage({ path: A('assets/sprites/' + im + '.png'), x: x + 0.25, y: 1.82, w: 0.9, h: 0.9, sizing: { type: 'contain', w: 0.9, h: 0.9 } });
      t(s, n, { x, y: 2.8, w: 1.4, h: 0.3, fontSize: 11.5, bold: true, align: 'center' }); t(s, d, { x, y: 3.12, w: 1.4, h: 0.3, fontSize: 9, align: 'center', color: C.dim }); });
    t(s, '지역 진행', { x: 0.5, y: 3.85, w: 6, h: 0.3, fontSize: 13, bold: true, color: C.gold });
    ['마을 허브', '포자 숲', '잿불 화산', '그림자 성당', '검은 증류소'].forEach((r, i) => { const x = 0.5 + i * 2.5;
      box(s, x, 4.25, 2.0, 0.6, { fill: { color: i == 4 ? '2A1838' : C.panel } }); t(s, r, { x, y: 4.25, w: 2.0, h: 0.6, fontSize: 13, bold: true, align: 'center', valign: 'middle' });
      if (i < 4) t(s, '→', { x: x + 2.0, y: 4.25, w: 0.5, h: 0.6, fontSize: 16, color: C.gold, align: 'center', valign: 'middle' }); });
    s.addImage({ path: MED('still_puzzle.png'), x: 0.5, y: 5.1, w: 2.4, h: 1.35 }); s.addImage({ path: MED('still_quest.png'), x: 3.0, y: 5.1, w: 2.4, h: 1.35 });
    t(s, [{ text: '단서로 길을 여는 퀘스트', options: { bold: true, color: C.teal, breakLine: true } }, { text: '메인 4 · 서브 10 · 단서 7(조합 3). 던전 2층마다 지역 퍼즐. 목표 화살표와 미니맵 ★이 다음 길을 알려준다.' }], { x: 5.6, y: 5.1, w: 7.2, h: 0.95, fontSize: 12, valign: 'top' });
    box(s, 5.6, 6.15, 7.25, 0.42, { fill: { color: '0A2A2E' }, line: { color: C.teal, width: 0.5 } });
    t(s, 'v2.0.0  ·  테스트 109  ·  맵 11  ·  보스 10  ·  스킬 14', { x: 5.6, y: 6.15, w: 7.25, h: 0.42, fontSize: 12, bold: true, color: C.teal, align: 'center', valign: 'middle' });
    s.addNotes(NOTES[3]); }

  // 5 감사
  { const s = pres.addSlide({ masterName: 'M' });
    t(s, 'THANK YOU', { x: 0.5, y: 0.7, w: 7, h: 0.4, fontSize: 14, bold: true, color: C.teal, charSpacing: 4 });
    t(s, '솥의 견습생', { x: 0.5, y: 1.15, w: 7, h: 1.0, fontSize: 48, bold: true });
    t(s, 'CAULDRON APPRENTICE', { x: 0.5, y: 2.15, w: 7, h: 0.4, fontSize: 18, bold: true, color: C.gold, charSpacing: 4 });
    t(s, '뭉치가 숨긴 진실, 직접 확인해 주세요.\n브라우저만 있으면 지금 바로 플레이할 수 있습니다.', { x: 0.5, y: 2.85, w: 7, h: 0.8, fontSize: 15, color: C.dim, lineSpacingMultiple: 1.2 });
    t(s, 'TEAM', { x: 0.5, y: 4.0, w: 3, h: 0.3, fontSize: 12, bold: true, color: C.gold, charSpacing: 3 });
    ['오대훈', '김준영', '김준석'].forEach((n, i) => { const x = 0.5 + i * 2.3; box(s, x, 4.4, 2.1, 1.0); t(s, n, { x, y: 4.4, w: 2.1, h: 1.0, fontSize: 20, bold: true, align: 'center', valign: 'middle' }); });
    const L = { url: URL, tooltip: '솥의 견습생 플레이' };
    s.addShape(pres.shapes.RECTANGLE, { x: 8.3, y: 0.9, w: 4.4, h: 5.6, fill: { color: C.panel }, line: { color: C.gold, width: 1 }, hyperlink: L });
    t(s, 'PLAY NOW', { x: 8.3, y: 1.1, w: 4.4, h: 0.4, fontSize: 16, bold: true, color: C.gold, align: 'center', charSpacing: 4 });
    s.addImage({ data: qr, x: 9.2, y: 1.65, w: 2.6, h: 2.6, hyperlink: L });
    t(s, [{ text: 'cauldron-apprentice.onrender.com', options: { hyperlink: L } }], { x: 8.4, y: 4.4, w: 4.2, h: 0.4, fontSize: 13, color: C.teal, align: 'center' });
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 9.1, y: 5.05, w: 2.8, h: 0.7, rectRadius: 0.1, fill: { color: C.teal }, line: { type: 'none' }, hyperlink: L });
    t(s, [{ text: '▶ 지금 플레이', options: { hyperlink: L } }], { x: 9.1, y: 5.05, w: 2.8, h: 0.7, fontSize: 18, bold: true, color: C.bg, align: 'center', valign: 'middle' });
    t(s, 'v2.0.0 · Phaser 3 · VARCO 3D · PixelOE · Sonniss', { x: 8.3, y: 5.95, w: 4.4, h: 0.3, fontSize: 9.5, color: C.dim, align: 'center' });
    s.addNotes(NOTES[4]); }

  await pres.writeFile({ fileName: OUT }); console.log('ok');
})();
