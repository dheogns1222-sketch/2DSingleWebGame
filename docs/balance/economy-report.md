# 재화·재료·해금 측정 보고 (P6·P2)

- 생성: `node tools/econ-report.mjs --write` · 게임 v3.3.2 · 모형 `src/sim/economy.js` (balance.js 시간축 재사용)
- **측정 전용**: 수치·가격·드롭률 변경 없음. 목표 구간은 전부 **TBD**(미승인). 아래 값은 모형 추정치다.
- 시간축 끝 317.8분 (balance.totalHours 5.29h = 317.4분, 차이는 반올림)
- Monte Carlo: seed 20261207(+행 번호), 표본 10000회/행

## 0. 가정 (ASSUMPTION — 실측 아님)

| 이름 | 값 | 의미 |
|---|---|---|
| SELL_SHARE | 0.5 | 지역에서 새로 들어온 잉여 재료 중 판매 비율 (0%·100%는 순 골드 범위 열) |
| SELL_OLD_GEAR | true | 장비 교체 시 이전 장비 판매 |
| GEAR_SOURCE | buy > mini > craft > quest | 장비 획득 경로 우선순위 |
| POTIONS_PER_BOSS | hp_potion 3, mp_potion 3 | 보스 도전 1회당 구매 물약 × 재도전 1.5 |
| POTIONS_PER_HUNT_HOUR | hp_potion 0, mp_potion 0 | 사냥 중 물약(미측정) |
| INVEST | true | 마을 복구 투자를 열린 지역에서 바로 함 |
| CATALYST_PER_BOSS | 1 | 온실 뒤 보스 도전 1회당 솥 촉매 구매 × 재도전 1.5 |
| GATHER_VISITS | 1 | 채집 지점 맵당 채집 횟수 |
| CHESTS_OPENED | 1 | 보물상자 개봉 비율 |
| KILL_WEIGHT | spawnCap | 몹 종류 비율 = 스폰 지점 cap ÷ 종류 수 |
| ELITE | REGIONS.elite | 엘리트 비율(스포너 45초 쿨다운·첫 마리 한정 미반영 → 과대 추정 쪽) |
| PUZZLE_AT_BOSS | true | 던전 퍼즐 해결 = 그 층 보스 직전 |
| 처치 수 | REGIONS.killsPerHour × 밴드 분 | progression.js 어림값(보스 소환몹 제외) |

런타임 사본(Phaser 모듈 인라인 → 테스트가 원본 소스와 대조): 판매가 ÷2, 상자 골드 15~40×맵 배수, 상자 아이템 2~3개, 보스 골드 기본 50+50×번호, 사망 손실 30%, 대장간 강화 = story.stage ≥ 2.

## 1. 지역별 골드 흐름

| 지역 | 분 | 처치 | 시작 | 몹 | 상자 | 필드보스 | 보스 | 퀘스트 | 구장비 판매 | 재료 판매(50%) | 유입 계 | 장비 구매 | 강화 | 물약 | 재료 구매 | 마을 투자 | 촉매 | 티어 승급 | 소비 계 | 순 | 누적 | 순(판매0%~100%) | 골드/분 | 1회 사망 손실 | 체력물약 회복/최대HP |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| forest | 90.9 | 491 | 30 | 722 | 303 | 110 | 190 | 240 | 25 | 833 | 2453 | 305 | 0 | 756 | 0 | 0 | 0 | 160 | 1221 | 1232 | 1232 | 399 ~ 2065 | 27 | 370 | 15.4% (Lv13) |
| volcano | 87.8 | 457 | 0 | 1683 | 495 | 160 | 290 | 250 | 45 | 1202 | 4125 | 0 | 0 | 567 | 6 | 600 | 540 | 320 | 2033 | 2092 | 3324 | 890 ~ 3294 | 47 | 997 | 7.4% (Lv35) |
| cathedral | 87.5 | 412 | 0 | 1677 | 688 | 75 | 380 | 660 | 22 | 1152 | 4653 | 0 | 3320 | 567 | 1 | 1500 | 540 | 480 | 6408 | -1755 | 1569 | -2907 ~ -602 | 53.2 | 471 | 5.0% (Lv55) |
| distillery | 51.5 | 204 | 0 | 783 | 275 | 0 | 400 | 0 | 0 | 680 | 2138 | 0 | 0 | 189 | 7 | 2500 | 180 | 600 | 3476 | -1338 | 231 | -2018 ~ -658 | 41.5 | 69 | 3.9% (Lv73) |

## 1-1. 스킬 티어(연금 승급): 레벨 마일스톤 지급 → 기대 티어 단계 → 결정 제작·승급 골드

가정: balance.tierSkills = 받은 결정 원석을 딜 순위 스킬에 넓게(Ⅰ 먼저) 쓴다. 승급 골드 Ⅰ 40 · Ⅱ 120 · Ⅲ 200, 원석 1·2·3개/단계. 설계: docs/superpowers/specs/2026-12-07-skill-tier-design.md

| 지역 | Lv 구간 | 마일스톤 | 지급 | 새 단계 Ⅰ/Ⅱ/Ⅲ | 결정 재료 | 승급 골드 | 구간 끝 기대 티어 |
|---|---|---|---|---|---|---|---|
| forest | 0~25 | 10·20 | crystal_ore 4, catalyst 1 | 4/0/0 | crystal_ore 4, glowshroom 4, water 4 | 160 | wind_blade Ⅰ, ember Ⅰ, spark Ⅰ, ice_shard Ⅰ, fire_ring -, frost - |
| volcano | 25~45 | 30·40 | crystal_ore 6, catalyst 1 | 2/2/0 | crystal_ore 6, glowshroom 4, water 4, ember_dust 2 | 320 | wind_blade Ⅱ, ember Ⅱ, spark Ⅰ, ice_shard Ⅰ, brazier Ⅰ, spore Ⅰ |
| cathedral | 45~65 | 50·60 | crystal_ore 8, catalyst 1 | 0/4/0 | crystal_ore 8, glowshroom 4, water 4, ember_dust 4 | 480 | wind_blade Ⅱ, ember Ⅱ, spark Ⅱ, ice_shard Ⅱ, lava Ⅱ, ice_lance Ⅱ |
| distillery | 65~80 | 70·80 | crystal_ore 11, catalyst 3 | 0/0/3 | crystal_ore 9, glowshroom 3, water 3, ember_dust 3, ghost_ess 3 | 600 | wind_blade Ⅲ, ember Ⅲ, spark Ⅲ, ice_shard Ⅱ, lava Ⅱ, poison_bloom Ⅱ |

## 2. 재료 수지 (기대값, 누적 재고는 판매 후)

| 지역 | 재료 | 유입 | 소비 | 누적 재고 | 부족 |
|---|---|---|---|---|---|
| forest | slime_gel | 120.2 | 0 | 60.1 |  |
| forest | bat_wing | 82 | 0 | 41 |  |
| forest | hard_shell | 37.5 | 0 | 18.8 |  |
| forest | herb | 38.3 | 1 | 18.6 |  |
| forest | glowshroom | 84 | 4 | 40 |  |
| forest | water | 7.1 | 5 | 1.1 |  |
| forest | hp_potion | 5.5 | 0 | 2.8 |  |
| forest | hp_potion2 | 1 | 0 | 0.5 |  |
| forest | rage_potion | 1 | 0 | 0.5 |  |
| forest | spore_core | 1 | 0 | 0.5 |  |
| forest | mp_potion | 1 | 0 | 0.5 |  |
| forest | crystal_ore | 4 | 4 | 0 |  |
| forest | catalyst | 1 | 0 | 0.5 |  |
| volcano | ember_dust | 145.2 | 4 | 70.6 |  |
| volcano | hard_shell | 125 | 0 | 81.3 |  |
| volcano | herb | 10.1 | 3 | 20.7 |  |
| volcano | water | 4.1 | 7 | 0 |  |
| volcano | glowshroom | 6.6 | 15 | 28.3 |  |
| volcano | hp_potion | 3.5 | 0 | 4.5 |  |
| volcano | hp_potion2 | 0.5 | 0 | 0.8 |  |
| volcano | rage_potion | 0.5 | 0 | 0.8 |  |
| volcano | bat_wing | 65.5 | 1 | 72.7 |  |
| volcano | lava_heart | 1 | 0 | 0.5 |  |
| volcano | crystal_ore | 6 | 6 | 0 |  |
| volcano | catalyst | 1 | 0 | 1 |  |
| volcano | slime_gel | 0 | 2 | 58.1 |  |
| volcano | spore_core | 0 | 1 | -0.5 | **부족** |
| cathedral | ember_dust | 33.7 | 29 | 58.5 |  |
| cathedral | ghost_ess | 161.4 | 16 | 72.7 |  |
| cathedral | herb | 9.1 | 12 | 13.2 |  |
| cathedral | water | 4.6 | 5 | 0 |  |
| cathedral | glowshroom | 3.1 | 25 | 4.8 |  |
| cathedral | hp_potion | 3.5 | 0 | 6.3 |  |
| cathedral | hp_potion2 | 0.5 | 0 | 1 |  |
| cathedral | rage_potion | 0.5 | 0 | 1 |  |
| cathedral | bat_wing | 88.1 | 0 | 116.8 |  |
| cathedral | shadow_gem | 1 | 0 | 0.5 |  |
| cathedral | crystal_ore | 8 | 8 | 0 |  |
| cathedral | catalyst | 1 | 0 | 1.5 |  |
| cathedral | lava_heart | 0 | 1 | -0.5 | **부족** |
| cathedral | hard_shell | 0 | 28 | 53.3 |  |
| distillery | ghost_ess | 43 | 23 | 71.2 |  |
| distillery | ember_dust | 46.2 | 3 | 78.6 |  |
| distillery | glowshroom | 47 | 3 | 25.3 |  |
| distillery | herb | 0.8 | 0 | 13.6 |  |
| distillery | water | 0.8 | 3 | 0 |  |
| distillery | hp_potion | 1 | 0 | 6.8 |  |
| distillery | shadow_gem | 1 | 0 | 1 |  |
| distillery | crystal_ore | 11 | 9 | 1 |  |
| distillery | catalyst | 3 | 0 | 3 |  |

## 3. 장비 경로: 모형(balance GEAR) 장착 시점 vs 획득 가능 시점

| GEAR Lv | 장비 | 경로 | 골드 | 재료 | 모형 장착(분) | 경로 획득 가능(분) | 늦음 | 모든 경로(경로@분) |
|---|---|---|---|---|---|---|---|---|
| 8 | ember_staff | buy | 90 | - | 26.7 | 0 |  | buy@0 craft@0 |
| 8 | moss_robe | buy | 50 | - | 26.7 | 0 |  | buy@0 craft@0 |
| 8 | wing_charm | buy | 45 | - | 26.7 | 0 |  | buy@0 craft@0 |
| 12 | boots_flame | mini:king_slime | 0 | - | 42.9 | 37.3 |  | mini:king_slime@37 |
| 20 | shell_robe | buy | 120 | - | 68.3 | 0 |  | buy@0 craft@0 quest:s8@91 |
| 26 | spore_staff | craft | 0 | spore_core 1, ember_dust 1 | 103.1 | 99.9 |  | craft@100 |
| 46 | lava_charm | craft | 0 | lava_heart 1, hard_shell 1 | 190.9 | 178.8 |  | craft@179 quest:s1@216 |

## 4. 강화: 모형 강화 단계 vs 대장간 강화 개방

| GEAR Lv | 지역 | 목표 + | 장비 수 | 골드 | 재료 | 모형 시점(분) | 대장간 개방(분) | 개방 전 |
|---|---|---|---|---|---|---|---|---|
| 8 | forest | +0 | 3 | 0 | - | 26.7 | 178.8 |  |
| 12 | forest | +0 | 4 | 0 | - | 42.9 | 178.8 |  |
| 20 | forest | +0 | 4 | 0 | - | 68.3 | 178.8 |  |
| 26 | volcano | +0 | 4 | 0 | - | 103.1 | 178.8 |  |
| 46 | cathedral | +2 | 4 | 480 | glowshroom 20, herb 12 | 190.9 | 178.8 |  |
| 50 | cathedral | +4 | 4 | 1440 | ember_dust 24, hard_shell 12 | 203.4 | 178.8 |  |
| 60 | cathedral | +5 | 4 | 1400 | ghost_ess 16 | 235.8 | 178.8 |  |

## 5. 확률 재료: 모으는 데 드는 처치 수 (닫힌 식 = 정확 DP · MC 교차 확인)

★ = P90 사냥 시간 상위 3 (기준선 아님, 목표 TBD). "밴드 대비" = P90 처치 ÷ 그 맵 밴드 전체 처치 수.

|  | 목적 | 재료 | 개수 | 맵 | 1킬 기대 | 중앙 | P90 | 평균 | MC 중앙 | MC P90 | MC seed | P90 사냥(분) | 밴드 대비 | P90/중앙 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
|  | 퀘스트 s5 미아의 꽃 | herb | 5 | forest | 0.128 | 37 | 65 | 40.1 | 37 | 65 | 20261207 | 8.7 | 0.34 | 1.76 |
|  | 퀘스트 s8 브론의 껍질 | hard_shell | 5 | d2 | 0.241 | 20 | 34 | 21.4 | 20 | 34 | 20261208 | 4.9 | 0.24 | 1.7 |
|  | 퀘스트 s10 피오나의 정수 | ghost_ess | 3 | d3 | 0.34 | 8 | 16 | 9.3 | 8 | 17 | 20261209 | 2.5 | 0.13 | 2 |
|  | d2 바위 퍼즐(서리 물약) | slime_gel | 1 | d1b | 0.232 | 4 | 11 | 5 | 4 | 11 | 20261210 | 1.5 | 0.07 | 2.75 |
|  | d2 바위 퍼즐(서리 물약) | bat_wing | 1 | d2 | 0.227 | 4 | 12 | 5.4 | 4 | 11 | 20261211 | 1.7 | 0.09 | 3 |
|  | 제작 spore_staff (Lv26) | ember_dust | 1 | volcano | 0.392 | 2 | 6 | 3.1 | 2 | 7 | 20261212 | 0.9 | 0.03 | 3 |
|  | 제작 lava_charm (Lv46) | hard_shell | 1 | d2b | 0.241 | 4 | 11 | 5 | 4 | 11 | 20261213 | 1.6 | 0.08 | 2.75 |
| ★ | 강화 +2 일괄(장비 4개, Lv46) | glowshroom | 20 | d1b | 0.232 | 85 | 113 | 87 | 85 | 113 | 20261214 | 15.1 | 0.75 | 1.33 |
| ★ | 강화 +2 일괄(장비 4개, Lv46) | herb | 12 | forest | 0.128 | 92 | 133 | 94.9 | 92 | 133 | 20261215 | 17.7 | 0.7 | 1.45 |
| ★ | 강화 +4 일괄(장비 4개, Lv50) | ember_dust | 24 | cathedral | 0.199 | 119 | 157 | 121.4 | 120 | 158 | 20261216 | 24.8 | 0.99 | 1.32 |
|  | 강화 +4 일괄(장비 4개, Lv50) | hard_shell | 12 | d2b | 0.241 | 49 | 70 | 50.4 | 49 | 71 | 20261217 | 10 | 0.5 | 1.43 |
|  | 강화 +5 일괄(장비 4개, Lv60) | ghost_ess | 16 | d3 | 0.34 | 47 | 63 | 47.6 | 46 | 63 | 20261218 | 9.9 | 0.5 | 1.34 |

망각 재료(스킬 초기화 열쇠, 상자 확률):

| 지역 | 재료 | 지역 상자 수 | 상자당 확률 | 상자 전부 열어도 못 얻을 확률 | 낚시 확률 | 낚시 90% 도달 횟수 |
|---|---|---|---|---|---|---|
| forest | forget_moss | 7 | 0.15 | 0.321 | 0.05 | 45 |
| volcano | forget_ember | 7 | 0.15 | 0.321 | 0.05 | 45 |
| cathedral | forget_bell | 7 | 0.15 | 0.321 | 0.05 | 45 |

## 6. 해금 시점과 간격 (P2)

★ = 직전 해금과의 간격 상위 3 (목표 TBD). 연금 계열(조합 수 조건)은 레시피 발견 모형이 없어 제외.

|  | 분 | Lv | 해금 | 간격(분) |
|---|---|---|---|---|
|  | 9 | 1 | 스킬 트리 1단계(Lv1) | 9 |
|  | 9 | 1 | 지역 진입: forest | 0 |
|  | 14.1 | 3 | 스킬 슬롯 3칸(Lv3) | 5.1 |
|  | 21.6 | 6 | 스킬 슬롯 4칸(Lv6) | 7.5 |
|  | 31.8 | 10 | 스킬 슬롯 5칸(Lv10) | 10.2 |
|  | 37.3 | 11 | 필드 보스 king_slime 처치 — 보상 boots_flame | 5.5 |
|  | 40.3 | 11 | 필드 보스 alpha_wolf 처치 — 보상 boots_wind | 3 |
|  | 50.4 | 15 | 스킬 트리 2단계(Lv15) | 10.1 |
|  | 50.4 | 15 | 스킬 슬롯 6칸(Lv15) | 0 |
|  | 64.9 | 19 | 문지기 lt1 처치 — 아래층 개방 | 14.5 |
| ★ | 90.9 | 25 | 지역 진입: volcano | 26 |
|  | 90.9 | 25 | 군주 boss1 처치 — 마법서 spore, 레시피 힌트 3 | 0 |
|  | 90.9 | 25 | 특수 노드 spore(lords=1) | 0 |
|  | 115.6 | 30 | 스킬 트리 3단계(Lv30) | 24.7 |
|  | 128.1 | 33 | 필드 보스 mimic 처치 — 보상 charm_gold | 12.5 |
|  | 148.2 | 40 | 특수 노드 time_stop(puzzles=2) | 20.1 |
|  | 152.7 | 40 | 문지기 lt2 처치 — 아래층 개방 | 4.5 |
| ★ | 178.8 | 45 | 지역 진입: cathedral | 26.1 |
|  | 178.8 | 45 | 군주 boss2 처치 — 마법서 lava, 레시피 힌트 5 | 0 |
|  | 178.8 | 45 | 대장간 강화 개방(m3 완료) | 0 |
|  | 178.8 | 45 | 특수 노드 lava(lords=2) | 0 |
|  | 203.4 | 50 | 스킬 트리 4단계(Lv50) | 24.6 |
|  | 215.8 | 53 | 필드 보스 knight 처치 — 보상 boots_shadow | 12.4 |
|  | 235.8 | 60 | 특수 노드 rewind(puzzles=3 goldFish=true) | 20 |
|  | 240.3 | 60 | 문지기 lt3 처치 — 아래층 개방 | 4.5 |
| ★ | 266.3 | 65 | 지역 진입: distillery | 26 |
|  | 266.3 | 65 | 군주 boss3 처치 — 마법서 chain, 레시피 힌트 4 | 0 |
|  | 266.3 | 65 | 특수 노드 chain(lords=3) | 0 |
|  | 266.3 | 65 | 특수 노드 soul_drain(lords=3 lv=60) | 0 |
|  | 287 | 70 | 스킬 트리 5단계(Lv70) | 20.7 |
| ★ | 317.8 | 80 | 최종 boss4 처치 | 30.8 |

