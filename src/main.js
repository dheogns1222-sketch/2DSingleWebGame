import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from './data.js';
import { World } from './scenes/World.js';
import { applyLevelDesign } from './sim/tuning.js';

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
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [World],
  });
});
// 창 크기가 바뀌면 다시 맞춤 (전체화면·창 이동 대응)
const refit = () => window.GAME && window.GAME.scale.refresh();
window.addEventListener('resize', refit);
window.addEventListener('load', () => setTimeout(refit, 50));
