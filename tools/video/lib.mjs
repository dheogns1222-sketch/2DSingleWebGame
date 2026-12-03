// 발표 영상 캡처 공용 헬퍼 (playwright-core + Edge). 게임 소스는 수정하지 않는다.
import { chromium } from 'playwright-core';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
export const ROOT = path.resolve(import.meta.dirname, '../..');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function open(name, { record = true, fresh = true } = {}) {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    ...(record ? { recordVideo: { dir: path.join(ROOT, 'tools/video/_raw', name), size: { width: 1280, height: 720 } } } : {}),
  });
  const t0 = Date.now();
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERR', e.message));
  await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href);
  await page.waitForSelector('#title button', { timeout: 30000 });
  return { browser, ctx, page, name, t0 };
}
export const G = `(()=>{const g=Object.values(window).find(v=>v&&v.scene&&v.scene.keys);return g})()`;
export const W = `(()=>{const g=Object.values(window).find(v=>v&&v.scene&&v.scene.keys);return g.scene.keys.World})()`;
export const ev = (page, code) => page.evaluate(`(()=>{const W=${W};${code}})()`);
export async function close({ browser, ctx, page, name }) {
  const v = page.video();
  await ctx.close(); await browser.close();
  return v ? v.path() : null;
}
