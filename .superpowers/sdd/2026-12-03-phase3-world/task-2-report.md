# Task 2 보고 — 몹 AI·스포너·분리 조향

## 구현
- `src/sim/mobAI.js`: `nextMobState`(idle→notice 0.35s→chase→return, leash 초과/4s 시야상실 시 귀환, 귀환 중 재인지 없음), `wanderStep`(지점 반경 랜덤 목표, 도착 후 1~3s 정지), `AI_DEFAULTS`(aggro150/leash240/healRate 2%/s).
- `src/sim/spawner.js`: `normalizePoints`(기본 cap3·respawn12·radius48), `pickSpawnPos`(최소 간격 18px), `createSpawner`(지점별 타이머·정예 쿨다운·맵 상한 `MAX_ACTIVE`=24). 지점 가득 → 타이머 리셋, 결원 시 respawn 초 후 결원만큼 한꺼번에 보충.
- `src/sim/separation.js`: 32px 버킷 공간 해시, 반경 14px 밀어내기 벡터(쌍별 정반대 = 대칭).
- `src/world/enemies.js`: `initSpawner`(E 지점 + `M.spawns[{x,y,types?,cap,respawn,radius}]` 타일좌표 지원), `spawnAt`, `spawnLoop`(보스 가드 유지, 화면 밖 + 플레이어 160px 이상 + 월드맵 600px 이내), `noticeMark`(느낌표 0.35s), `mobAI`. 지점 소속(`e.sp`) 일반몹만 신규 AI. 미니보스·보스 소환몹은 기존 로직 유지(홈 leash 150 등).
- `maploader.js`: 초기 배치를 `initSpawner` 로 교체. `data.js`: bat `aggro:190`(나머지는 기본값, 정의로 `aggro`/`leash` 개별 override 가능).
- `tests/mobAI.test.mjs` 12개: 상태 전이, 배회, 상한·재생성·정예 쿨다운, 최소 간격, 해시 이웃, 분리 대칭.

## 검증
`npm test` 69 pass / 0 fail, `npm run build` OK (index.html 은 커밋 제외). 실플레이(브라우저)는 미확인 — 아래 스니펫으로 컨트롤러 확인 요망.

## 콘솔 관찰 스니펫 (월드 씬 실행 중, 개발자 도구)
씬 접근 방법이 프로젝트마다 다르므로 `game.scene.getScene('World')` 가정:
```js
const w = game.scene.getScene('World');
// 플레이어 주변에 지점 소속 몹 여러 마리 강제 생성(상한 무시)
const pt = w.spawnPts[0];
for (let i = 0; i < 8; i++) w.spawnAt({ i: 0, x: w.player.x + 90 + i * 6, y: w.player.y + 10 * i, elite: false, type: null });
// 상태 분포를 0.5초마다 출력
setInterval(() => {
  const m = {};
  w.enemies.getChildren().forEach(e => { if (e.ai) m[e.ai.state] = (m[e.ai.state] || 0) + 1; });
  console.log(JSON.stringify(m), 'total', w.enemies.getChildren().length, 'spawner timers', w.spawner.st.map(s => s.timer.toFixed(1)).join(','));
}, 500);
```
관찰 포인트: aggro 안으로 걸어가면 `!` 후 chase, 멀리 달아나면 return(HP 회복), 겹친 몹이 서로 퍼짐, 죽이면 해당 지점 타이머 12s 후 보충.

## 우려
- canSee 는 거리 기반(aggro×1.8)이며 벽 시야선은 보지 않음 — 4s 상실은 사실상 "멀리 떨어짐".
- 월드맵 컬링(640px)된 몹은 지점 타이머로 다시 채워짐(원래 동작과 유사).
- 지점이 없는 몹(보스 소환 등)은 기존 aggro 260 직진 로직.

## 수정 보고 (리뷰 1차)
1. 끼임: `trackStuck`(1.5s 4px 미만 → stuck, 귀환 6s 초과 → timeout). return 중이면 지점으로 `body.reset` 순간이동 + idle, 배회 중이면 목표 폐기.
2. 피격 어그로: `aggroOnHit` — damageEnemy 에서 idle/notice → chase(lost=0).
3. `pickSpawnPos(..., walkable)` — 레이어 타일 collides 검사, 전부 실패 시 지점 중심.
4. `spawnAt` 최종 위치 재검증(화면 32px 여유·플레이어 160px 미만이면 보류). 초기 배치는 화면 검사 제외.
5. 컬링 거리 700.
테스트 3개 추가(총 72 pass), build OK.
