// The blast recipe (fire puffs that cool into smoke, sparks, embers, burning brands, grit, rocks, scorch, rings) is
// adapted from Sprite Fusion's open-source explosion (https://www.spritefusion.com/pixel-art-vfx/explosion),
// MIT License, Copyright (c) 2026 Hugo Duprez.
import { Particles, Bits, Lights, Blazes, P, PF, B, Rng, fit, band, flare, smooth, ease, TAU, WHITE, hex, mix } from "../../core/index.js";
import { stone, fireRamp, heatRamp, drawPs, draft, cull, scorch, rock, dome, glowDome, pool, trail, Plume, Column } from "./_lib.js";

export const meta = {
  name: "Big explosion",
  desc: "A huge ground blast in three beats: a white dome, a rolling fireball that climbs into a mushrooming smoke column, heavy rocks, and fires left burning.",
  tags: ["explosion", "fire", "smoke", "debris", "mushroom", "big", "ground", "one-shot"],
  size: [360, 300],
  origin: [180, 262],
  duration: 7.2,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ["#4a1712", "#c9281f", "#f2561d", "#ff8a2a", "#ffc23d", "#ffe26b", "#fff3a6", "#ffffff"], stone: "#4a3f69", seed: 11 },
};

const RAD = 30, POWER = 1.45, EARTH = 1.6;
// the plume's smoke, lit on top to sooty underneath
const SM = ["#83777f", "#6e6470", "#575060", "#3f3947", "#29242f"].map(hex);
// three detonations, a beat apart, climbing as they go
const BLASTS = [
  { t: 0, x: 0, y: -9, rad: RAD, power: POWER, main: true },
  { t: 0.13, x: -17, y: -30, rad: 17, power: 0.9 },
  { t: 0.25, x: 15, y: -46, rad: 15, power: 0.8 },
];

export function create(o) {
  const F = fit(o.palette, 8), FR = fireRamp(F), HR = heatRamp(FR), st = stone(o.stone), R = new Rng(o.seed), floor = () => 0, WARM = mix(F[3], F[6], 0.45);
  // [게임 수정] o.flash(0~1, 기본 1): 섬광 원판·흰 빛 크기와 세기 배율. 1 미만이면 흰색 대신 팔레트 밝은 색(대상 가림 최소)
  const FL = o.flash ?? 1, HOT = FL < 1 ? F[6] : WHITE, PZ = FL < 1 ? 0.5 + 0.4 * FL : 1; // PZ: 불덩이 입자 크기 배율
  const PN = FL < 1 ? 0.45 + 0.3 * FL : 1; // [게임 수정] PN: 불티 입자 수 배율(Lv3+ 다단 폭발이 겹쳐 화면이 하얗게 밝아지는 것 방지)
  // [게임 수정] o.calm(Lv3+, src/sim/skillFx.js calmFor): 잔류 줄임. 버섯구름·연기 기둥·바닥 먼지·바위를 작고 짧게, 충격 고리·바닥 빛을
  // 판정 반경 근처로. 착탄 뒤 0.2초부터 대상(몹·보스·탄)이 연기에 묻히던 문제. CM: 연기 수명 배율, CN: 잔해 개수 배율
  const CALM = !!o.calm, CM = CALM ? 0.45 : 1, CN = CALM ? 0.4 : 1, TEND = CALM ? 0.9 : 3.1;
  const [W, H] = meta.size, [OX, OY] = meta.origin, X0 = -OX + 3, X1 = W - OX - 3, Y0 = -OY + 3, Y1 = H - OY - 3;
  let blazes;
  // [게임 수정] 바위·불씨 좌우 퍼짐 0.55배, 바위 수명 3.6~5→1.1~1.6초, 바닥 불 3~4.4→1.2~2초.
  // 바닥 한 줄(y 0)에 내려앉은 바위·불이 화면을 가로지르는 검은 띠로 다음 스킬까지 남던 문제(시간 정지 Lv3 '검은 가로 줄')
  const ROCK_VX = 0.55;
  const ps = new Particles({ rng: R, ground: floor, sparks: [F[6], F[5], F[3], F[2]], onLand: (x, y) => blazes.add(x, y - 0.25, R.range(1.2, 2), R.range(0.7, 1.25)) });
  blazes = new Blazes(ps);
  const rocks = new Bits({ ground: floor }), lights = new Lights(), flashes = [], rings = [];
  const plume = new Plume(R, {
    x: 0, y: -34, rise: 118, tau: 1.25, drift: 4, tube: [9, 21], ring: [2, 19], grow: 1.0, n: 42, size: [6, 11], swell: 0.9,
    spin: 2.6, spinTau: 1.7, heat: 1.2, cool: 0.42, under: 0.5, tilt: 0.22, squash: 0.72, fade: [4.4, 6.4], spread: 22,
    // [게임 수정] calm: 버섯구름을 낮고 작게, 1초 남짓에 흩어짐(원본 4.4~6.4초 잔류)
    ...(CALM ? { y: -24, rise: 40, tube: [6, 12], ring: [2, 11], n: 20, size: [4, 7], fade: [0.7, 1.3], spread: 10 } : {}),
  });
  const column = new Column(R, { w: 5, foot: 18, speed: 85, size: [7, 11], n: 28, sway: 2.5, ...(CALM ? { size: [4, 7], n: 10 } : {}) }); // [게임 수정] calm: 가는 기둥
  const top = () => { const S = plume.shape(); return S.y + S.tube * 0.45; };
  let t = 0, next = 0;

  const blast = ({ x, y, rad, power, main }) => {
    // the later beats flash and ring in the air; the first is a dome on the floor (drawn from t)
    if (!main) flashes.push({ x, y, r: rad * 1.05 * FL, life: 0.06, max: 0.06 });
    if (!main) rings.push({ x, y, r0: rad * 0.45, r1: rad * 2.7, life: 0.36, max: 0.36, thick: 3, c: F[5] }, { x, y, r0: rad * 0.3, r1: rad * 1.6, life: 0.24, max: 0.24, thick: 1.8, c: F[3] });
    // light: a big warm flare (raised for a ground blast, so it lights the air and the floor gets a pool)
    lights.add(x, main ? y - 24 : y, (main ? 72 : rad * 3.4) * FL, WARM, 0.6 * power * FL, 0.8);
    lights.add(x, main ? y - 12 : y, (main ? 44 : rad * 1.6) * FL, HOT, 0.6 * FL, 0.1);
    const down = main ? 0.25 : Math.PI; // a ground blast throws nothing into the floor
    for (let i = 0; i < 5; i++) ps.spawn(P.FIRE, x + R.range(-2.5, 2.5), y + R.range(-2.5, 2.5), R.range(-20, 20), R.range(-40, -10), R.range(0.18, 0.3), 0, R.range(rad * 0.4 * PZ, rad * 0.55 * PZ));
    for (let i = 0; i < Math.round(26 * power * PN); i++) {
      const a = main ? R.range(-Math.PI - down, down) : R.range(0, TAU), d = R.range(0, rad * 0.55), sp = R.range(40, 200) * power;
      ps.spawn(P.FIRE, x + Math.cos(a) * d, y + Math.sin(a) * d, Math.cos(a) * sp, Math.sin(a) * sp * 0.8 - 40, R.range(0.55, 1.15), 0, R.range(rad * 0.22 * PZ, rad * 0.46 * PZ), 0, R.chance(CALM ? 0.15 : 0.45) ? PF.SMOKES | PF.BIG : 0); // [게임 수정] calm: 연기로 식는 불덩이 비율 45→15%
    }
    for (let i = 0; i < 5; i++) {
      const a = R.range(-Math.PI, 0), d = R.range(rad * 0.1, rad * 0.5);
      ps.spawn(P.SMOKE, x + Math.cos(a) * d, y + Math.sin(a) * d, Math.cos(a) * 30, Math.sin(a) * 20 - 30, R.range(0.9, 1.5) * CM, hex("#221d26"), R.range(rad * 0.15, rad * 0.26), R.range(0.06, 0.2), PF.BIG); // [게임 수정] * CM: calm 연기 수명
    }
    for (let i = 0; i < Math.round(8 * power * CN); i++) { // [게임 수정] * CN·CM: calm 큰 연기 덩이 수·수명
      const a = R.range(-Math.PI, 0), d = R.range(0, rad * 0.7), sp = R.range(15, 90);
      ps.spawn(P.SMOKE, x + Math.cos(a) * d, y + Math.sin(a) * d, Math.cos(a) * sp, Math.sin(a) * sp * 0.6 - 35, R.range(1.8, 2.8) * CM, 0, R.range(rad * 0.26, rad * 0.4), R.range(0.12, 0.45), PF.BIG);
    }
    for (let i = 0; i < Math.round(80 * power); i++) {
      const a = R.range(0, TAU), sp = R.range(170, main ? 470 : 380);
      ps.spawn(P.SPARK, x, y, Math.cos(a) * sp, Math.sin(a) * sp - 70, R.range(0.2, 0.65));
    }
    for (let i = 0; i < Math.round(30 * power); i++) {
      const a = R.range(0, TAU), sp = R.range(30, 150);
      ps.spawn(P.EMBER, x + Math.cos(a) * rad * 0.4, y + Math.sin(a) * rad * 0.4, Math.cos(a) * sp, Math.sin(a) * sp - 75, R.range(1.4, 3), F[3]);
    }
    if (!main) return;
    // burning brands that land and keep the ground on fire
    for (let i = 0; i < Math.round(14 * CN); i++) { // [게임 수정] * CN: calm 바닥 불씨(남는 불) 수
      const a = -Math.PI / 2 + R.range(-1.3, 1.3), sp = R.range(160, 340);
      ps.spawn(P.BRAND, x, y, Math.cos(a) * sp * ROCK_VX, Math.sin(a) * sp, R.range(0.8, 1.5));
    }
    // the ground's part: dust rolling out along the floor, a dust column, grit and heavy rocks thrown up
    // [게임 수정] calm: 바닥으로 구르는 먼지·먼지 기둥을 적게·짧게·좁게(원본은 좌우 150px까지 2초 넘게 깔림)
    for (let i = 0; i < Math.round(18 * CN); i++) {
      const s = R.sign();
      ps.spawn(P.SMOKE, s * R.range(0, RAD * 0.6), -R.range(1, 6), s * R.range(3, 9) * RAD * CM, -R.range(2, 15), R.range(1.3, 2.2) * CM, st.dust, R.range(8, 12) * (CALM ? 0.6 : 1), R.range(0, 0.06), PF.BIG);
    }
    for (let i = 0; i < Math.round(EARTH * 12 * CN); i++)
      ps.spawn(P.SMOKE, R.range(-0.3, 0.3) * RAD, -R.range(2, RAD * 0.6), R.range(-15, 15), -R.range(60, 190) * EARTH * 0.6, R.range(1.6, 2.6) * CM, st.dust, R.range(8, 12) * (CALM ? 0.6 : 1), R.range(0, 0.15), PF.BIG);
    for (let i = 0; i < Math.round(EARTH * RAD * 4); i++) {
      const u = R.range(-1, 1), a = -Math.PI / 2 + u * 0.55, sp = R.range(5, 15) * RAD * (1 - 0.45 * Math.abs(u));
      ps.spawn(P.GRIT, u * 0.25 * RAD, -1, Math.cos(a) * sp, Math.sin(a) * sp, R.range(1.4, 2.4), R.pick([st.light, st.body, st.body, st.shade]), R.chance(0.45) ? 2 : 1);
    }
    for (let i = 0; i < Math.round(26 * CN); i++) { // [게임 수정] * CN: calm 바위 수
      const big = i < 10, hot = R.chance(0.45), sx = R.sign();
      rocks.add({ kind: B.CHUNK, x: R.range(-0.4, 0.4) * RAD, y: -4, vx: sx * R.range(30, big ? 120 : 150) * ROCK_VX, vy: -R.range(big ? 280 : 320, big ? 480 : 560), g: 1, drag: 0.3, bounce: 0.3, life: R.range(1.1, 1.6), a: R.range(0, TAU), va: R.range(-14, 14), s: big ? R.range(2.6, 3.8) : R.range(1.2, 2.4), heat: hot ? R.range(0.6, 1) : 0 });
    }
  };

  return {
    update(dt) {
      t += dt;
      while (next < BLASTS.length && t >= BLASTS[next].t) blast(BLASTS[next++]);
      if (t > 0.08) plume.update(dt);
      const S = plume.shape(), k = 1 - smooth(2.2, 3.1, t);
      // the column: smoke and fire boil up off the floor into the fireball, dust is drawn in along the ground
      if (t > 0.2 && t < TEND) { // [게임 수정] TEND: calm이면 0.9초에 기둥 공급 끝
        if (R.chance(8 * k * dt)) ps.spawn(P.SMOKE, R.range(-10, 10), -R.range(1, 6), R.range(-8, 8), -R.range(40, 80), R.range(1.5, 2.3), st.dust, R.range(5, 8), 0, PF.BIG);
        if (t < Math.min(1.5, TEND) && R.chance(16 * dt)) ps.spawn(P.FIRE, R.range(-6, 6), -R.range(4, 14), R.range(-10, 10), -R.range(90, 150), R.range(0.5, 0.8), 0, R.range(4, 7.5), 0, R.chance(0.5) ? PF.SMOKES | PF.BIG : 0);
        if (t > 0.45 && R.chance(12 * k * dt)) {
          const s = R.sign();
          ps.spawn(P.SMOKE, s * R.range(40, 120), -R.range(1, 4), -s * R.range(10, 30), -R.range(0, 5), R.range(1.3, 1.9), st.dust, R.range(3.5, 5.5), 0, PF.BIG);
        }
      }
      // the fireball sheds embers, then ash drifts down out of the cloud
      if (t > 0.3 && t < 3 && R.chance(10 * plume.hot() * dt)) {
        const a = R.range(0, TAU);
        ps.spawn(P.EMBER, S.x + Math.cos(a) * (S.ring + S.tube), S.y + Math.sin(a) * S.tube * 0.5, Math.cos(a) * R.range(40, 90), -R.range(10, 60), R.range(1.2, 2.4), F[3]);
      }
      // [게임 수정] calm: 재 날림 없음
      if (!CALM && t > 1.4 && t < 4.6 && R.chance(7 * dt)) ps.spawn(P.FLAKE, S.x + R.range(-1, 1) * (S.ring + S.tube), S.y + S.tube * 0.6, R.range(-6, 6), R.range(0, 10), R.range(2, 3), R.pick([SM[1], SM[2], F[2]]), R.range(0.6, 1.2));
      column.update(dt, top(), t > 0.22 && t < Math.min(2.5, TEND) ? 1 : 0); // [게임 수정] TEND
      draft(ps, dt, { x: 0, top: S.y + S.tube * 0.4, w: 9 + 7 * Math.min(1, t), up: 170, pull: 130, low: 12, reach: 130, k: 1 - smooth(2.5, 3.8, t) });
      for (const a of [flashes, rings]) for (let i = a.length - 1; i >= 0; i--) if ((a[i].life -= dt) <= 0) a.splice(i, 1);
      // rocks: molten ones cool and trail smoke and flame; every hard landing kicks up dust
      for (const b of rocks.list) b.pvy = b.vy;
      rocks.update(dt);
      for (let i = rocks.list.length - 1; i >= 0; i--) {
        const b = rocks.list[i];
        if (b.x < X0 + 4 || b.x > X1 - 4) {
          rocks.list.splice(i, 1);
          continue;
        }
        if (b.heat > 0) {
          b.heat = Math.max(0, b.heat - dt * 0.3);
          if (!b.rest && b.heat > 0.25) {
            (b.pts ??= []).push({ x: b.x, y: b.y, t });
            if (R.chance(14 * dt)) ps.spawn(P.FIRE, b.x, b.y, b.vx * 0.1, b.vy * 0.1 - 8, R.range(0.16, 0.3), 0, R.range(1.2, 2.2));
          } else if (b.rest && R.chance(3 * b.heat * dt)) ps.spawn(P.SMOKE, b.x, b.y - 1, R.range(-3, 3), -R.range(5, 12), R.range(0.8, 1.4), 0, R.range(1.6, 2.6));
        }
        const landed = (b.pvy > 0 && b.vy <= 0) || (b.rest && !b.dusted);
        if (landed && b.pvy > 60) {
          for (let j = 0; j < 2 + Math.round(b.s); j++) ps.spawn(P.DUST, b.x + R.range(-1.5, 1.5), -0.5, R.sign() * R.range(10, 50), -R.range(2, 20), R.range(0.3, 0.7), st.dust, R.range(1.3, 1 + b.s));
          if (b.heat > 0.5 && !b.dusted) blazes.add(b.x, -0.25, R.range(1.2, 2.2), 0.45);
        }
        if (b.rest) b.dusted = true;
        if (b.pts) while (b.pts.length && t - b.pts[0].t > 0.45) b.pts.shift();
      }
      blazes.update(dt);
      ps.update(dt);
      cull(ps, X0, Y0, X1, Y1);
      lights.update(dt);
    },
    drawBack(p) {
      // [게임 수정] calm: 그을음 반폭 52→30, 2초 안에 사라짐 · 바닥 충격 띠 132→72px
      scorch(p, HR, t, CALM ? 20 : 28, 3.4, 1 - (CALM ? smooth(0.8, 1.5, t) : smooth(1.2, 2.2, t)), 3); // [게임 수정] 그을음 반폭 52→28(calm 30→20)·2.2초 안에 사라짐: 탑다운에서 3줄 높이 104px 그을음이 '검은 가로 줄'로 5초 남던 문제
      const k = t / 0.6, BW = CALM ? 72 : 132;
      if (k < 1) band(p, 0, 0.5, BW * ease.outCubic(k), 0.16, Math.max(1, 6 * (1 - k)), 1.15 - k, [st.body, st.light, F[3], F[6]], (g) => Math.sin(g) < 0);
      drawPs(p, ps, "back", FR);
      column.draw(p, top(), FR, SM, 1 - t / 1.4, plume.hot());
      plume.draw(p, FR, SM);
      blazes.drawBack(p);
    },
    draw(p) {
      const k = t / 0.6, BW = CALM ? 72 : 132;
      if (k < 1) band(p, 0, 0.5, BW * ease.outCubic(k), 0.16, Math.max(1, 6 * (1 - k)), 1.15 - k, [st.body, st.light, F[3], F[6]], (g) => Math.sin(g) >= 0);
      // the first beat: a white hero frame, a dome of white-hot air that cools into the fire, a flare, a shell of light
      // [게임 수정] 흰 원판·흰 빛에 o.flash 적용(DZ). 첫 섬광은 남기되(타격감) 반지름을 줄여 대상이 덜 묻히게
      const DZ = FL < 1 ? 0.5 + 0.5 * FL : 1;
      if (t < 0.04) {
        dome(p, F, 0, Math.round(44 * DZ), 1);
        p.glow(0, -30, 68 * DZ, HOT, 0.6 * DZ);
      } else if (t < 0.11) dome(p, F, 0, Math.round((38 - (t - 0.04) * 120) * DZ), 1 - (t - 0.04) / 0.07);
      for (const b of rocks.list) {
        if (b.pts) trail(p, b.pts, t, FR, SM, 0.45, 0.6 + b.s * 0.3, b.heat);
        rock(p, b, st, FR);
      }
      drawPs(p, ps, "front", FR);
      if (t < 0.24) flare(p, 0, -14, 70 * FL * Math.pow(1 - t / 0.24, 1.4), (1 - t / 0.24) * FL, F);
      if (t < 0.5) {
        const u = t / 0.5, r = 34 + (CALM ? 40 : 80) * ease.outCubic(u); // [게임 수정] calm: 충격 고리 끝 반경 114→74(판정 60~80 근처)
        p.ring(0, 0, r, Math.max(1, 3 * (1 - u) + 0.5), u < 0.3 ? F[6] : u < 0.6 ? F[5] : F[3], (v, a) => (Math.sin(a) > 0 ? 0 : Math.min(1, (1 - u) * 1.6)));
        glowDome(p, 0, 0, r, 6, F[4], 0.35 * (1 - u));
      }
      for (const f of flashes) {
        const k2 = f.life / f.max, r = f.r * (0.8 + 0.2 * k2);
        p.circle(f.x, f.y, r + 1.2, F[2]);
        p.circle(f.x, f.y, r, k2 > 0.45 ? F[6] : F[5]);
        p.circle(f.x, f.y, r * 0.6, k2 > 0.45 ? HOT : F[6]);
      }
      for (const r of rings) {
        const k2 = r.life / r.max, e = 1 - Math.pow(k2, 3);
        p.ring(r.x, r.y, r.r0 + (r.r1 - r.r0) * e, Math.max(1, r.thick * k2 + 0.4), r.c, Math.min(1, k2 * 1.6));
      }
      // the fireball lights the floor under it while it burns
      const hot = plume.hot(), flash = Math.max(0, 1 - t / 0.9);
      pool(p, 0, 1, CALM ? 70 : 150, CALM ? 10 : 22, F[3], (0.24 * hot + 0.5 * flash * flash) * (CALM ? 0.6 : 1)); // [게임 수정] calm: 바닥 빛 웅덩이 150×22→70×10, 진하기 0.6배
      lights.draw(p);
    },
  };
}
