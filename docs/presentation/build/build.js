// 솥의 견습생 소개 덱 (5장) — pptxgenjs
const pptxgen = require('pptxgenjs');
const path = require('path');
const IMG = (n) => path.join(__dirname, 'shots', n + '.png');
const URL = 'https://cauldron-apprentice.onrender.com';
const OUT = process.argv[2] || path.join(__dirname, '솥의견습생_소개.pptx');

const F = 'Malgun Gothic';
const COL = { bg: '17132B', panel: '241E42', panel2: '2E2752', text: 'F4F1FF', dim: 'B9B2D6', teal: '2AD4C0', gold: 'F7DC6F', purple: '8E6BE8' };
const W = 13.333, H = 7.5, M = 0.6;

const NOTES = require('./script.json').map((p) => p.say.join('\n\n'));
const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE';
pres.title = '솥의 견습생 — 게임 소개';
pres.theme = { headFontFace: F, bodyFontFace: F };
pres.defineSlideMaster({ title: 'DARK', background: { color: COL.bg },
  objects: [{ text: { text: '솥의 견습생 · Cauldron Apprentice', options: { x: M, y: H - 0.45, w: 6, h: 0.3, fontFace: F, fontSize: 10, color: '6F6894', margin: 0 } } }],
  slideNumber: { x: W - M - 0.5, y: H - 0.45, w: 0.5, h: 0.3, fontFace: F, fontSize: 10, color: '6F6894', align: 'right' } });

const t = (s, text, o) => s.addText(text, { fontFace: F, color: COL.text, margin: 0, isTextBox: true, ...o });
const title = (s, text, sub) => {
  t(s, text, { x: M, y: 0.45, w: W - 2 * M, h: 0.8, fontSize: 36, bold: true });
  if (sub) t(s, sub, { x: M, y: 1.22, w: W - 2 * M, h: 0.4, fontSize: 16, color: COL.dim });
};
const card = (s, x, y, w, h, color = COL.panel) =>
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12, fill: { color }, line: { color, width: 0 } });

// ---------- 1. 표지 ----------
{
  const s = pres.addSlide({ masterName: 'DARK' });
  s.addImage({ path: IMG('town_x3'), x: 6.55, y: 1.15, w: 6.2, h: 3.4875 });
  s.addShape(pres.shapes.RECTANGLE, { x: 6.55, y: 1.15, w: 6.2, h: 3.4875, fill: { type: 'none' }, line: { color: COL.teal, width: 2 } });
  s.addImage({ path: IMG('pl_down0'), x: 7.2, y: 3.55, w: 1.75, h: 1.75 * 26 / 26 });
  s.addImage({ path: IMG('cauldron'), x: 9.0, y: 4.35, w: 1.25, h: 1.25 });
  t(s, 'TOP-DOWN ALCHEMY ACTION RPG', { x: M, y: 1.4, w: 5.8, h: 0.4, fontSize: 14, bold: true, color: COL.teal, charSpacing: 3 });
  t(s, '솥의 견습생', { x: M, y: 1.9, w: 5.8, h: 1.3, fontSize: 60, bold: true });
  t(s, 'Cauldron Apprentice', { x: M, y: 3.15, w: 5.8, h: 0.5, fontSize: 22, color: COL.gold });
  t(s, '말하는 솥과 함께 마계 3군주를 물리치는\n견습 연금술사의 모험', { x: M, y: 3.95, w: 5.8, h: 0.9, fontSize: 18, color: COL.dim, lineSpacingMultiple: 1.2 });
  t(s, 'v1.0.0  ·  웹 브라우저에서 바로 플레이', { x: M, y: 5.5, w: 5.8, h: 0.4, fontSize: 14, color: COL.dim });
  s.addNotes(NOTES[0]);
}

// ---------- 2. 어떤 게임인가 ----------
{
  const s = pres.addSlide({ masterName: 'DARK' });
  title(s, '어떤 게임인가', '마을에서 출발해 넓은 들판을 지나 세 던전의 군주를 쓰러뜨리는 구조');
  // 왼쪽: 세계관
  card(s, M, 2.0, 5.2, 4.55);
  t(s, '이야기', { x: M + 0.35, y: 2.3, w: 4.5, h: 0.45, fontSize: 20, bold: true, color: COL.gold });
  t(s, [
    { text: '말하는 솥과 함께 모험을 떠난다', options: { bullet: true, breakLine: true } },
    { text: '몬스터 재료로 물약·장비·마법 연성', options: { bullet: true, breakLine: true } },
    { text: '갇힌 마을 사람 구출, 군주 토벌', options: { bullet: true } },
  ], { x: M + 0.35, y: 2.9, w: 4.5, h: 3.3, fontSize: 16, color: COL.text, paraSpaceAfter: 18, valign: 'top' });
  s.addImage({ path: IMG('pl_down0'), x: M + 0.35, y: 4.75, w: 1.6, h: 1.6 });
  s.addImage({ path: IMG('cauldron'), x: M + 1.95, y: 5.25, w: 1.1, h: 1.1 });
  t(s, '주인공과\n말하는 솥', { x: M + 3.25, y: 5.45, w: 1.8, h: 0.8, fontSize: 13, color: COL.dim });
  // 오른쪽: 흐름 + 보스
  const steps = [['마을', '상점 · 솥 · NPC'], ['들판', '112×72 큰 월드'], ['던전 3곳', '퍼즐로 봉인 해제'], ['군주 3명', '보스전']];
  const x0 = 6.3, sw = 1.5, gap = 0.18;
  steps.forEach(([a, b], i) => {
    const x = x0 + i * (sw + gap);
    card(s, x, 2.0, sw, 1.3, i === 3 ? COL.purple : COL.panel2);
    t(s, a, { x, y: 2.17, w: sw, h: 0.45, fontSize: 17, bold: true, align: 'center' });
    t(s, b, { x: x + 0.08, y: 2.67, w: sw - 0.16, h: 0.45, fontSize: 11, color: i === 3 ? COL.text : COL.dim, align: 'center' });
  });
  card(s, x0, 3.55, 4 * sw + 3 * gap, 3.0);
  ['boss1', 'boss2', 'boss3'].forEach((k, i) => s.addImage({ path: IMG(k), x: x0 + 0.45 + i * 2.15, y: 3.75, w: 1.8, h: 1.8 }));
  ['이끼 동굴의 군주', '잿불 광산의 군주', '그림자 성당의 군주'].forEach((n, i) =>
    t(s, n, { x: x0 + 0.2 + i * 2.15, y: 5.75, w: 2.3, h: 0.4, fontSize: 13, align: 'center', color: COL.dim }));
  s.addNotes(NOTES[1]);
}

// ---------- 3. 핵심 플레이 ----------
{
  const s = pres.addSlide({ masterName: 'DARK' });
  title(s, '핵심 플레이 3가지', '싸우고, 만들고, 탐험한다');
  s.addImage({ path: IMG('battle_x3'), x: M, y: 2.0, w: 6.0, h: 3.375 });
  s.addShape(pres.shapes.RECTANGLE, { x: M, y: 2.0, w: 6.0, h: 3.375, fill: { type: 'none' }, line: { color: COL.teal, width: 2 } });
  t(s, '실제 전투 화면 — 불씨탄과 서리 고리를 동시에 시전', { x: M, y: 5.5, w: 6, h: 0.35, fontSize: 12, color: COL.dim });
  const rows = [
    ['icon_ember', '마법 전투', '마법 23종 · 자동 타겟/즉발/설치/매설 4유형 · 슬롯 6칸'],
    ['icon_hp_potion', '솥 연금술', '조합 16종 · 도감은 ??? → 힌트 → 완성으로 채워짐'],
    ['icon_fish_gold', '탐험과 생활', '큰 월드 5지역 · 낚시 · 마을 사람 구출 · 숨은 벽'],
  ];
  rows.forEach(([ic, h, d], i) => {
    const y = 2.0 + i * 1.18;
    card(s, 7.0, y, 5.73, 1.0);
    s.addImage({ path: IMG(ic), x: 7.2, y: y + 0.18, w: 0.64, h: 0.64 });
    t(s, h, { x: 8.1, y: y + 0.12, w: 4.4, h: 0.4, fontSize: 18, bold: true, color: COL.gold });
    t(s, d, { x: 8.1, y: y + 0.52, w: 4.5, h: 0.38, fontSize: 13, color: COL.dim });
  });
  s.addNotes(NOTES[2]);
}

// ---------- 4. 제작 방식 ----------
{
  const s = pres.addSlide({ masterName: 'DARK' });
  title(s, '이렇게 만들었다', 'AI 이미지 생성 + 웹 기술 + 팀 검수 흐름');
  const stats = [['126', 'VARCO로 만든 그림'], ['23', '마법 종류'], ['1', '파일로 빌드되는 게임']];
  stats.forEach(([n, l], i) => {
    const x = M + i * 4.13, w = 3.85;
    card(s, x, 1.95, w, 2.05);
    t(s, n, { x, y: 2.1, w, h: 1.1, fontSize: 60, bold: true, color: COL.teal, align: 'center' });
    t(s, l, { x, y: 3.3, w, h: 0.45, fontSize: 15, color: COL.dim, align: 'center' });
  });
  const flow = ['VARCO\n이미지 생성', '자동 슬라이스\n도트 정리', 'Phaser 3\n게임 빌드', '팀원 작업\ndev 검수', 'main 승인\nRender 배포'];
  const fw = 2.12, fg = 0.36;
  flow.forEach((f, i) => {
    const x = M + i * (fw + fg);
    card(s, x, 4.5, fw, 1.35, i === 4 ? COL.purple : COL.panel2);
    t(s, f, { x, y: 4.5, w: fw, h: 1.35, fontSize: 15, bold: true, align: 'center', valign: 'middle', lineSpacingMultiple: 1.1 });
    if (i < 4) s.addShape(pres.shapes.RIGHT_TRIANGLE, { x: x + fw + 0.1, y: 5.05, w: 0.16, h: 0.25, rotate: 90, fill: { color: COL.teal }, line: { color: COL.teal, width: 0 } });
  });
  t(s, '버전 규칙 a.b.c — 배포 / 대규모 기능 / 기능 반영', { x: M, y: 6.15, w: 8, h: 0.35, fontSize: 12, color: COL.dim });
  s.addNotes(NOTES[3]);
}

// ---------- 5. 플레이 링크 ----------
{
  const s = pres.addSlide({ masterName: 'DARK' });
  t(s, '지금 바로 플레이해 보세요', { x: M, y: 0.9, w: W - 2 * M, h: 0.9, fontSize: 40, bold: true, align: 'center' });
  t(s, '설치 없이 크롬·엣지 브라우저에서 실행됩니다', { x: M, y: 1.75, w: W - 2 * M, h: 0.45, fontSize: 18, color: COL.dim, align: 'center' });
  // 플레이 버튼 (클릭 시 게임 실행)
  const bx = W / 2 - 2.6, by = 2.75, bw = 5.2, bh = 1.45;
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: bx, y: by, w: bw, h: bh, rectRadius: 0.3, fill: { color: COL.teal }, line: { color: COL.teal, width: 0 }, hyperlink: { url: URL, tooltip: '게임 실행' } });
  s.addShape(pres.shapes.ISOSCELES_TRIANGLE, { x: bx + 0.55, y: by + 0.4, w: 0.65, h: 0.65, rotate: 90, fill: { color: COL.bg }, line: { color: COL.bg, width: 0 }, hyperlink: { url: URL, tooltip: '게임 실행' } });
  t(s, [{ text: '게임 실행', options: { hyperlink: { url: URL, tooltip: '게임 실행' }, color: COL.bg } }],
    { x: bx + 1.45, y: by, w: bw - 1.7, h: bh, fontSize: 34, bold: true, valign: 'middle' });
  t(s, [{ text: URL, options: { hyperlink: { url: URL }, color: COL.gold, underline: { style: 'sng' } } }],
    { x: M, y: 4.45, w: W - 2 * M, h: 0.45, fontSize: 18, align: 'center' });
  s.addImage({ path: IMG('pl_castside1'), x: 1.3, y: 3.0, w: 2.2, h: 2.2, hyperlink: { url: URL, tooltip: '게임 실행' } });
  s.addImage({ path: IMG('cauldron'), x: 10.1, y: 3.35, w: 1.7, h: 1.7, hyperlink: { url: URL, tooltip: '게임 실행' } });
  card(s, 2.4, 5.3, 8.53, 1.2);
  t(s, '조작  방향키 이동 · Ctrl 공격 · A~H 마법 · Space 대화 · B 마을 귀환 · M 지도', { x: 2.7, y: 5.3, w: 8, h: 0.6, fontSize: 15, valign: 'middle' });
  t(s, '슬라이드 쇼에서 버튼·캐릭터·주소를 클릭하면 게임이 열립니다', { x: 2.7, y: 5.85, w: 8, h: 0.5, fontSize: 12, color: COL.dim, valign: 'middle' });
  s.addNotes(NOTES[4]);
}

pres.writeFile({ fileName: OUT }).then((f) => console.log('saved', f));
