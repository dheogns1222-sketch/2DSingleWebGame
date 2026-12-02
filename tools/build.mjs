// 빌드: src → index.html 하나 (JS·CSS·이미지 인라인). 더블클릭 실행 + Render 정적 배포용.
// 사용: node tools/build.mjs [--serve]
import { build } from 'esbuild';
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, basename, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = await build({
  entryPoints: [join(ROOT, 'src/main.js')],
  bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', legalComments: 'none',
  define: { __VERSION__: JSON.stringify(JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version) },
});
const js = out.outputFiles[0].text;
const css = readFileSync(join(ROOT, 'src/style.css'), 'utf8');

// assets/sprites/*.png → window.EMBED (VARCO 이미지가 자리표시를 대신함)
const embed = {};
const dir = join(ROOT, 'assets/sprites');
if (existsSync(dir))
  for (const f of readdirSync(dir).filter((f) => extname(f).toLowerCase() === '.png'))
    embed[basename(f, '.png')] = 'data:image/png;base64,' + readFileSync(join(dir, f)).toString('base64');

let html = readFileSync(join(ROOT, 'src/index.template.html'), 'utf8');
const safe = (s) => s.replace(/<\/script/gi, '<\\/script');
html = html
  .replace('/*__CSS__*/', () => css)
  .replace('/*__EMBED__*/', () => `window.EMBED=${JSON.stringify(embed)};`)
  .replace('/*__JS__*/', () => safe(js));
writeFileSync(join(ROOT, 'index.html'), html);
console.log(`index.html ${(html.length / 1024).toFixed(0)} KB · 이미지 ${Object.keys(embed).length}장`);

if (process.argv.includes('--serve')) {
  const port = 5173;
  http.createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(readFileSync(join(ROOT, 'index.html')));
  }).listen(port, () => console.log(`http://localhost:${port}`));
}
