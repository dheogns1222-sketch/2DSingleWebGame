# 플레이 로그 쿼리 이름표

개발 빌드(테스트 exe · `npm run build:dev` · `npm run dev`)의 상세 플레이 로그와, 그 로그를 읽는 쿼리의 이름·정의를 한곳에 둔다.

- 쿼리 정의(단일 출처): `src/sim/logQueries.js` — 이름과 같은 순수 함수 `Q_이름(events, opts) → { cols, rows, sum }`.
- 같은 함수를 세 곳이 부른다: 분석서 `node tools/calibrate.mjs <playlog.json> --out <파일.md>` · 게임 안 개발 명령 `q <쿼리|list> [전투번호]` · 테스트 `tests/logQueries.test.mjs`.
- 기록: `src/devhook.js`(출시 빌드에서는 빈 함수). 로그 내보내기 = 개발 명령 `log`, 비우기 = `logclear`.
- 분석서 앵커: 분석서(`docs/balance/sample-analysis.md` 등)의 섹션 제목이 쿼리 이름과 같다(`## Q_SKILL_DMG` → `#q_skill_dmg`).
- 코드 위치는 줄 번호가 다른 작업으로 밀릴 수 있어 grep 검색어를 함께 적는다(테스트가 검색어 존재를 확인). 줄 번호는 2026-12-10 작성 시점.

## 공통 규칙

| 항목 | 내용 |
|---|---|
| 시각 `t` | 벽시계 ms(`Date.now()`). 보스전 안의 `sec`만 게임 시간(초) |
| 묶음 | `dmg`·`heal`·`mana`·`status`·`shield`는 같은 키의 기록을 첫 기록부터 1초 안이면 합산(`n` = 횟수, `t1` = 마지막 시각). 1시간 플레이도 수천 건 |
| 링버퍼 | 20000건(넘치면 오래된 것부터 버림) |
| 창(window) | 쿼리 옵션 `fight`(보스전 번호, `boss_start`→`boss_end`/`death`) 또는 `from`·`to`(ms). 없으면 로그 전체 |
| 전투 시간 | 창이 있으면 창 길이, 없으면 첫~마지막 `cast`·`dmg`·`hit` 사이(초). DPS·분당 피격의 분모 |
| 실제량 | 피해는 처치 초과분(넘친 피해), 회복·마력은 최대치를 넘친 양을 뺀 값 |

## 이벤트 스키마

| kind | 필드 | 뜻 | 기록 지점 |
|---|---|---|---|
| `cast` | `sk` 스킬 id · `lv` 강화 Lv · `tier` 적용 티어 · `mp` 마력 소비 · `n` 시전 순간 사거리(없으면 반경·120px) 안 적 수 | 스킬 시전 1회(실제로 나간 것만, 쿨·마력 부족·귀환 제외) | `src/world/skills.js` · grep `devLog('cast'` (186줄) |
| `dmg` (묶음) | `src` 스킬 id / `basic`(스킬 없는 피해: 기본 공격·보호막 반사·되돌린 탄) / `poison:<스킬 id>`(중독 틱) · `elem` 원소 · `tgt` 보스 id 또는 몹 종류 · `boss` · `amt` 실제 피해 · `raw` 깎은 양 · `kill` 처치 수 · `n` 타수 | 적에게 준 피해 | `src/world/enemies.js` · grep `devDmg(e, amt` (248줄) |
| `heal` (묶음) | `src` 스킬 id / 물약 id / `regen`(재생 버프 틱) / `<스킬>:drain`(흡혈) / `rest`(기록 안 된 체력 증가 = 휴식·마을·부활) · `amt` 실제 회복 · `raw` 시도량 · `n` | 체력 회복 | 아래 회복 표 |
| `shield` (묶음) | `op` `gen`(생성)·`abs`(흡수) · `src` 스킬·물약 id(`?` = 출처 표시 없는 생성, 예: 종소리 보호막) · `amt` | 보호막 | `src/world/enemies.js` · grep `devShieldAbs(ab)` (382줄) 외 |
| `buff` | `op` `start`·`refresh`·`end` · `name` 버프 키(rage·bless·shield·regen·manaflow·focus·light·sprint…) · `src` · `dur` 시작 시 지속(초) · `sec` 끝날 때 실제 유지(초, 첫 시작부터) | 버프 | 시작: 시전·물약 지점, 끝: `src/dev/devtools.js` · grep `devWatch(S.state` (0.1초 감시) |
| `status` (묶음) | `src` 스킬 id · `st` `slow`·`stun`·`poison`·`freeze` · `tgt` 보스 id 또는 `mob` · `dur` 명목 지속 합 · `n` 부여 수 | 상태이상 부여 | `src/world/skills.js` · grep `devStatus(e, sk)` (427줄) |
| `mana` (묶음) | `src` 물약 id / `essence`(정수 흡수) / `crystal`(마나 결정) / 마력 순환 스킬 id / `<스킬>:back`(방패 흡수 환원) / `regen`(기록 안 된 마력 증가 = 자연 재생·장비·버프) · `amt` · `raw` | 마력 회복(소비는 `cast.mp`) | 아래 마력 표 |
| `hpcost` | `src` · `amt` | 스킬이 깎은 자기 체력(마력 순환) | `src/world/skills.js` · grep `devLog('hpcost'` (93줄) |
| `snap` | `hpMax` · `mpMax` · `lv` | 최대치 표본(바뀔 때만) | `src/devhook.js` · grep `devLog('snap'` |
| `hit` | `src` 원인(`보스id:공격` > 보스 id > 몹 종류 > `bullet`·`zone`) · `amt` · `hpPct` 최대 체력 비율 · `map` · `lv` | 체력이 실제로 깎인 피격(보호막에 다 막힌 것 제외) | `src/world/enemies.js` · grep `devLog('hit'` (391줄) |
| `boss_start` | `boss` · `lv` | 보스 깨어남(전투 시작) | `src/world/boss.js` · grep `devLog('boss_start'` (306줄) |
| `phase` | `boss` · `from` · `to` · `hpPct` · `sec` 전투 시작부터(게임 초) | 페이즈 전환(연출 유무 무관) | `src/world/boss.js` · grep `devLog('phase'` (328줄) |
| `boss_phase` | `boss` · `phase` · `hpPct` | 페이즈 전환 연출(컷)이 있는 전환만(기존) | `src/world/boss.js` · grep `devLog('boss_phase'` (799줄) |
| `boss_end` | `boss` · `lv` · `sec` 처치 시간(게임 초) | 보스 처치 | `src/world/boss.js` · grep `devLog('boss_end'` (869줄) |
| `death` · `lvup` · `drop` · `forget` · `fish` | 기존 | 사망·레벨업·판정 | `src/world/enemies.js`·`src/world/extras.js` |

### 회복·마력·보호막·버프 기록 지점

| 이벤트 | 출처 | 위치 |
|---|---|---|
| heal | 치유 스킬(heal_mist 등) | `src/world/skills.js` · grep `devHeal(id, s.hp, st2.hp` (103줄) |
| heal | 재생 버프 틱 `regen` | `src/world/skills.js` · grep `devHeal('regen'` (529줄) |
| heal | 설치형 치유(토템) | `src/world/skills.js` · grep `devHeal(sk.id, this.state.hp` (506줄) |
| heal | 연쇄 흡혈 `<스킬>:drain` | `src/world/skills.js` · grep `devHeal(sk.id + ':drain'` (415줄) |
| heal | 탄 흡혈 `<스킬>:drain` | `src/world/combat.js` · grep `devHeal(b.sk.id + ':drain'` (174줄) |
| heal | 물약 | `src/world/economy.js` · grep `devHeal(id, s.hp, st.hp, healAmount` (24줄) |
| mana | 물약 · 마력 영약 | `src/world/economy.js` · grep `devMana(id, s.mp, st.mp, manaAmount` (26줄) · grep `devMana(id, s.mp, st.mp, st.mp)` (30줄) |
| mana | 정수 흡수 `essence` | `src/world/skills.js` · grep `devMana('essence'` (27줄) |
| mana | 마력 순환 | `src/world/skills.js` · grep `devMana(id, s.mp, st2.mp, gain)` (95줄) |
| mana | 방패 환원 `<스킬>:back` | `src/world/skills.js` · grep `devMana(sk.id + ':back'` (369줄) |
| mana | 마나 결정 `crystal` | `src/world/enemies.js` · grep `devMana('crystal'` (359줄) |
| shield gen | 마력 방패 · 치유 방패 · 영약 | `src/world/skills.js` · grep `devShield(id, s)` (110·122줄) · `src/world/economy.js` · grep `devShield(id, s)` (29줄) |
| buff start | 스킬 버프 · 재생 · 물약 버프 | `src/world/skills.js` · grep `devBuff(sk.buff, id, sk.dur)` (118줄) · grep `devBuff('regen'` (106줄) · `src/world/economy.js` · grep `devBuff(it.buff, id, it.dur)` (33줄) |
| status freeze | 시간 정지 | `src/world/skills.js` · grep `devStatusN(id, 'freeze'` (130줄) |
| 잔차(rest·regen)·buff end·snap | 0.1초 감시 | `src/devhook.js` · grep `export function devWatch` |

기록하지 않는 것(알려진 빈칸): 연쇄 번개의 기본 둔화(`e.slow = 1`)·탄 명중 둔화(`slowOnHit`)는 status 없음 · 종소리 보호막은 출처 `?` · 보호막 반사·되돌린 탄 피해는 `basic`으로 묶임.

## 쿼리

각 쿼리: 정의 · 단위 · 소스(kind·필드) · 코드 위치 · 분석서 앵커.

### Q_SKILL_CASTS
- 정의: 스킬별 시전 횟수, 평균 강화 Lv, 최대 티어, 마력 합, 평균 대상 수(시전 순간 사거리 안 적).
- 단위: 회 · Lv · 마력 · 명
- 소스: `cast`(sk·lv·tier·mp·n)
- 코드: `src/world/skills.js` · grep `devLog('cast'` (186줄)
- 분석서: `#q_skill_casts`

### Q_SKILL_DMG
- 정의: 출처별 실제 피해 합, 점유율(%), DPS = 합 ÷ 전투 시간, 타수, 넘친 피해(raw − amt), 처치 수. 요약 `top` = 피해 1위.
- 단위: 피해 · % · 피해/초
- 소스: `dmg`(src·amt·raw·n·kill)
- 코드: `src/world/enemies.js` · grep `devDmg(e, amt` (248줄)
- 분석서: `#q_skill_dmg`

### Q_ELEM_DMG
- 정의: 원소(스킬 트리 계열 키 · `basic` · `poison`)별 피해 합·점유율·DPS·타수.
- 단위: 피해 · %
- 소스: `dmg`(elem·amt·n)
- 코드: `src/world/enemies.js` · grep `elemOf(sk || this._dmgSk, color)); // 개발 로그` (248줄)
- 분석서: `#q_elem_dmg`

### Q_HEAL_BY_SRC
- 정의: 출처별 실제 회복(넘친 양 제외)·넘친 양·넘침 비율·횟수. `rest`(휴식·마을·부활)는 따로 보이고 합계(`sum.heal`)에서 뺀다.
- 단위: 체력
- 소스: `heal`(src·amt·raw·n)
- 코드: 위 회복 표 (예: `src/world/economy.js` · grep `devHeal(id, s.hp, st.hp, healAmount` 24줄)
- 분석서: `#q_heal_by_src`

### Q_SHIELD
- 정의: 출처별 보호막 생성량·흡수량·흡수율(흡수 ÷ 생성), 생성 횟수. 흡수는 마지막으로 보호막을 만든 출처로 기록.
- 단위: 체력
- 소스: `shield`(op·src·amt)
- 코드: `src/world/enemies.js` · grep `devShieldAbs(ab)` (382줄) · 생성은 위 표
- 분석서: `#q_shield`

### Q_BUFF_UPTIME
- 정의: 버프별 시작·갱신 횟수, 총 지속(같은 버프 구간의 합집합, 초), 유지율 = 총 지속 ÷ 창 길이(%). 끝나지 않은 버프는 시작 + 지속 또는 창 끝까지.
- 단위: 초 · %
- 소스: `buff`(op·name·src·dur·sec)
- 코드: `src/world/skills.js` · grep `devBuff(sk.buff, id, sk.dur)` (118줄) · 끝 = `src/dev/devtools.js` · grep `devWatch(S.state`
- 분석서: `#q_buff_uptime`

### Q_STATUS
- 정의: 출처·종류·대상별 부여 횟수와 명목 지속 합(겹쳐 갱신된 것도 더함 — 실제 걸려 있던 시간이 아니라 '건 양').
- 단위: 회 · 초
- 소스: `status`(src·st·tgt·n·dur)
- 코드: `src/world/skills.js` · grep `devStatus(e, sk)` (427줄) · grep `devStatusN(id, 'freeze'` (130줄)
- 분석서: `#q_status`

### Q_MANA
- 정의: 소비(시전, 스킬별 −) · 회복(출처별 +, `regen` = 기록 안 된 마력 증가 = 자연 재생) · 순변화 · 초당 소비.
- 단위: 마력
- 소스: `cast`(sk·mp) · `mana`(src·amt)
- 코드: `src/world/skills.js` · grep `devLog('cast'` (186줄) · 위 마력 표
- 분석서: `#q_mana`

### Q_HIT_SRC
- 정의: 피격 원인별 횟수·피해·점유율·누적 체력 비율·최대 한 방(최대 체력 대비 %).
- 단위: 회 · 체력 · %
- 소스: `hit`(src·amt·hpPct)
- 코드: `src/world/enemies.js` · grep `devLog('hit'` (391줄)
- 분석서: `#q_hit_src`

### Q_HIT_GAP
- 정의: 연속 피격 사이 간격의 평균·중앙·최소(초), 분당 피격 = 피격 수 ÷ 전투 시간(분).
- 단위: 초 · 회/분
- 소스: `hit`(t)
- 코드: `src/world/enemies.js` · grep `devLog('hit'` (391줄)
- 분석서: `#q_hit_gap`

### Q_NET_DMG
- 정의: 순피해 = 받은 피해(hit) + 스킬 체력 소모(hpcost) − 회복(heal, rest 제외). 최대 체력 배수 = ÷ 최대 체력(마지막 `snap.hpMax`, 없으면 hit의 amt÷hpPct 중앙값). 보호막 흡수는 참고 행(이미 hit에서 빠져 있음).
- 단위: 체력 · 최대 체력 배수
- 소스: `hit` · `hpcost` · `heal` · `shield` · `snap`
- 코드: `src/world/enemies.js` · grep `devLog('hit'` · `src/devhook.js` · grep `devLog('snap'`
- 분석서: `#q_net_dmg`

### Q_TTK
- 정의: 보스전(`boss_start` → `boss_end` 처치 / `death` 사망 / 끝 없음 open)별 실측 시간 vs 시뮬레이터 `balance.bossTTK(id)`(권장 레벨), 실측/시뮬.
- 단위: 초
- 소스: `boss_start`·`boss_end`(sec)·`death`
- 코드: `src/world/boss.js` · grep `devLog('boss_end'` (869줄)
- 분석서: `#q_ttk`

### Q_PHASE
- 정의: 보스전마다 페이즈 구간(시작 초·길이 초·진입 체력 %). 마지막 구간 끝 = 처치·사망 시각.
- 단위: 초 · %
- 소스: `phase`(boss·to·hpPct·sec) · `boss_start` · `boss_end` · `death`
- 코드: `src/world/boss.js` · grep `devLog('phase'` (328줄)
- 분석서: `#q_phase`

## 사용 예

```
` (백틱) → q list            쿼리 목록 + 지금 로그의 보스전 번호
` → q Q_SKILL_DMG            로그 전체
` → q skill_dmg 0            첫 보스전만 (Q_ 생략·소문자 가능)
` → log                      playlog_*.json 내보내기
node tools/calibrate.mjs playlog_*.json --out docs/balance/analysis.md
```
