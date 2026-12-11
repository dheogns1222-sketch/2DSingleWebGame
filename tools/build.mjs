// 빌드: src → index.html 하나 (JS·CSS·이미지 인라인). 더블클릭 실행 + Render 정적 배포용.
// 사용: node tools/build.mjs [--serve] [--dev]
// --dev: 개발 명령·오버레이 포함, index.dev.html로 출력(커밋·배포 안 함). 기본(출시)은 개발 코드가 빌드에서 제거된다.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, basename, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DEV = process.argv.includes('--dev') || process.argv.includes('--serve');
const OUT = DEV ? 'index.dev.html' : 'index.html';
const out = await build({
  entryPoints: [join(ROOT, 'src/main.js')],
  bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', legalComments: 'none',
  define: { __DEV__: String(DEV), __VERSION__: JSON.stringify(JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version) },
});
const js = out.outputFiles[0].text;
const css = readFileSync(join(ROOT, 'src/style.css'), 'utf8');

// assets/sprites/*.png → window.EMBED (VARCO 이미지가 자리표시를 대신함)
const embed = {};
const dir = join(ROOT, 'assets/sprites');
if (existsSync(dir))
  // 정렬: 파일 시스템마다 목록 순서가 달라(Windows·Linux) 빌드 결과가 바뀌지 않게 고정
  for (const f of readdirSync(dir).filter((f) => extname(f).toLowerCase() === '.png').sort())
    embed[basename(f, '.png')] = 'data:image/png;base64,' + readFileSync(join(dir, f)).toString('base64');

// assets/audio/*.ogg → window.EMBED_AUDIO (효과음·지역 음악, base64)
const embedAudio = {};
const adir = join(ROOT, 'assets/audio');
if (existsSync(adir))
  for (const f of readdirSync(adir).filter((f) => extname(f).toLowerCase() === '.ogg').sort())
    embedAudio[basename(f, '.ogg')] = 'data:audio/ogg;base64,' + readFileSync(join(adir, f)).toString('base64');

// 폰트 4종 → @font-face (base64 woff2 인라인). 경로·가중치는 설치된 패키지 기준
const FONTS = [
  ['Galmuri11', 400, 'galmuri/dist/Galmuri11.woff2'],
  ['Galmuri11', 700, 'galmuri/dist/Galmuri11-Bold.woff2'],
  ['Pretendard', 400, 'pretendard/dist/web/static/woff2-subset/Pretendard-Regular.subset.woff2'],
  ['Pretendard', 600, 'pretendard/dist/web/static/woff2-subset/Pretendard-SemiBold.subset.woff2'],
];
const fontCss = FONTS.map(([fam, w, f]) =>
  `@font-face{font-family:"${fam}";font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${readFileSync(join(ROOT, 'node_modules', f)).toString('base64')}) format('woff2');}`).join('\n');

let html = readFileSync(join(ROOT, 'src/index.template.html'), 'utf8');
const safe = (s) => s.replace(/<\/script/gi, '<\\/script');
html = html
  .replace('/*__CSS__*/', () => fontCss + '\n' + css)
  .replace('/*__EMBED__*/', () => `window.EMBED=${JSON.stringify(embed)};window.EMBED_AUDIO=${JSON.stringify(embedAudio)};`)
  .replace('/*__JS__*/', () => safe(js));
// 줄바꿈 LF 통일: Windows(core.autocrlf=true)는 CSS·템플릿을 CRLF로 꺼내 둬서 빌드 결과에 섞였다(I-38) → 어느 PC든 같은 파일
html = html.replace(/\r\n?/g, '\n');
writeFileSync(join(ROOT, OUT), html);
console.log(`${OUT} ${(html.length / 1024).toFixed(0)} KB · 이미지 ${Object.keys(embed).length}장`);

if (process.argv.includes('--serve')) {
  const port = 5173;
  http.createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(readFileSync(join(ROOT, OUT)));
  }).listen(port, () => console.log(`http://localhost:${port}`));
}
