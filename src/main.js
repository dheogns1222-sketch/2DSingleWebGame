import Phaser from 'phaser';
/* global __DEV__ */
import { VIEW_W, VIEW_H } from './data.js';
import { World } from './scenes/World.js';
import { applyLevelDesign } from './sim/tuning.js';

if (__DEV__) import('./dev/devtools.js').then((m) => m.install()); // 개발 빌드 전용(출시 빌드에서 제거)
applyLevelDesign(); // C-1: 보스·필드 보스 수치를 레벨 디자인 조건에서 계산해 적용

// 폰트 로드 뒤 게임 시작 (Phaser 텍스트가 폴백 폰트로 굳는 것 방지). 실패·지연 시 1.5초 후 그냥 시작.
// document.fonts 미지원 환경은 대기 없이 바로 시작
const fontsReady = (document.fonts ? Promise.race([
  Promise.all(['12px Galmuri11', 'bold 12px Galmuri11', '12px Pretendard'].map((f) => document.fonts.load(f))).then(() => document.fonts.ready),
  new Promise((r) => setTimeout(r, 1500)),
]) : Promise.resolve()).catch(() => {});
fontsReady.then(() => {
  window.GAME = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'stage',
    width: VIEW_W,
    height: VIEW_H,
    pixelArt: true,
    roundPixels: true,
    backgroundColor: '#0b0a12',
    physics: { default: 'arcade', arcade: { debug: false } },
    // 도트 정수 배율: 창에 들어가는 최대 정수배로 확대, 남는 부분은 레터박스 (비정수 배율이면 도트가 2px·3px로 섞임)
    scale: { mode: Phaser.Scale.NONE, zoom: intZoom(), autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [World],
  });
});
// 창이 기준 해상도보다 작을 때만 1배 미만 허용(잘림 방지)
function intZoom() {
  const r = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  return r >= 1 ? Math.floor(r) : r;
}
// 창 크기가 바뀌면 다시 맞춤 (전체화면·창 이동 대응)
const refit = () => {
  if (!window.GAME) return;
  const z = intZoom();
  if (window.GAME.scale.zoom !== z) window.GAME.scale.setZoom(z);
  window.GAME.scale.refresh();
};
window.addEventListener('resize', refit);
window.addEventListener('load', () => setTimeout(refit, 50));
