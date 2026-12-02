// script.json + 슬라이드 이미지 → 발표자 대본 HTML (Edge로 PDF 인쇄)
const fs = require('fs');
const path = require('path');
const P = require('./script.json');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const img = (i) => 'data:image/png;base64,' + fs.readFileSync(path.join(__dirname, 'qa', `s${i + 1}.png`)).toString('base64');
const pages = P.map((p, i) => `
<section>
  <header><span class="no">${i + 1} / ${P.length}</span><h2>${esc(p.title)}</h2><span class="time">${esc(p.time)}</span></header>
  <img src="${img(i)}" alt="슬라이드 ${i + 1}">
  <p class="goal"><b>이 장의 목표</b> ${esc(p.goal)}</p>
  <h3>말할 내용</h3>
  ${p.say.map((s) => (s.startsWith('(') ? `<p class="act">${esc(s)}</p>` : `<p>${esc(s)}</p>`)).join('\n  ')}
  <div class="cols">
    <div><h3>꼭 짚을 것</h3><ul>${p.points.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
    <div><h3>예상 질문 · 주의</h3><ul>${p.qa.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
  </div>
</section>`).join('\n');
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>솥의 견습생 발표 대본</title><style>
@page { size: A4; margin: 14mm 15mm; }
* { box-sizing: border-box; }
body { font-family: 'Malgun Gothic', sans-serif; color: #1d1a2e; font-size: 10.5pt; line-height: 1.6; margin: 0; }
.cover { page-break-after: always; padding-top: 70mm; }
.cover h1 { font-size: 28pt; margin: 0 0 4mm; }
.cover p { color: #555; margin: 1.5mm 0; }
.cover table { margin-top: 12mm; border-collapse: collapse; width: 100%; }
.cover td { border-bottom: 1px solid #ddd; padding: 2.2mm 1mm; }
section { page-break-after: always; }
section:last-child { page-break-after: auto; }
header { display: flex; align-items: baseline; gap: 4mm; border-bottom: 2px solid #1d1a2e; padding-bottom: 2mm; margin-bottom: 4mm; }
header h2 { font-size: 16pt; margin: 0; flex: 1; }
.no, .time { color: #6b6489; font-size: 10pt; }
img { width: 100%; border-radius: 2mm; margin-bottom: 3mm; }
.goal { background: #eef7f5; border-radius: 2mm; padding: 2.5mm 3.5mm; margin: 0 0 3mm; }
.goal b { color: #128a7c; margin-right: 2mm; }
h3 { font-size: 11pt; margin: 3.5mm 0 1.5mm; color: #4b3fa0; }
p { margin: 0 0 2mm; }
.act { color: #128a7c; font-style: italic; }
.cols { display: flex; gap: 6mm; }
.cols > div { flex: 1; }
ul { margin: 0; padding-left: 5mm; }
li { margin-bottom: 1mm; }
</style></head><body>
<div class="cover">
  <h1>솥의 견습생 — 발표 대본</h1>
  <p>게임 소개 PPT(5장) 발표자용 페이지별 설명</p>
  <p>게임 주소: https://cauldron-apprentice.onrender.com · 버전 v1.0.0</p>
  <table>${P.map((p, i) => `<tr><td>${i + 1}</td><td>${esc(p.title)}</td><td style="text-align:right">${esc(p.time)}</td></tr>`).join('')}
  <tr><td></td><td><b>합계</b></td><td style="text-align:right"><b>약 6분 + 시연</b></td></tr></table>
  <p style="margin-top:10mm">사용법: 각 장의 "말할 내용"은 그대로 읽어도 되는 문장이고, 초록 기울임 글씨는 동작 안내입니다. 같은 내용이 PPT의 슬라이드 노트에도 들어 있습니다.</p>
</div>
${pages}
</body></html>`;
fs.writeFileSync(path.join(__dirname, 'script.html'), html);
console.log('script.html');
