import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from './data.js';
import { World } from './scenes/World.js';

window.GAME = new Phaser.Game({
  type: Phaser.CANVAS,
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
// 창 크기가 바뀌면 다시 맞춤 (전체화면·창 이동 대응)
const refit = () => window.GAME.scale.refresh();
window.addEventListener('resize', refit);
window.addEventListener('load', () => setTimeout(refit, 50));
