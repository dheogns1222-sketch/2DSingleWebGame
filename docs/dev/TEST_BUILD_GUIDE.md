솥의 견습생 — 테스트 빌드 안내 (개발 명령)
==========================================

이 메모는 테스트 빌드를 만들 때마다 자동으로 다시 써진다(tools/build-launcher-test.ps1).
원본: docs/dev/TEST_BUILD_GUIDE.md — 명령을 바꾸면 이 파일의 표와 히스토리를 함께 고친다.

■ 테스트 빌드란
- 바탕화면 "솥의 견습생 vX.Y.Z (테스트).exe" = 개발 명령이 들어 있는 빌드(index.dev.html).
- 저장 데이터는 테스트 전용 공간을 쓴다. 정식판 세이브는 건드리지 않는다.
- Render 배포판·정식 exe에는 개발 명령이 없다.
- 화면 왼쪽 아래 분홍 글씨 "DEV BUILD"가 보이면 테스트 빌드다.

■ 키
- `  (백틱, 숫자 1 왼쪽)  명령 창 열기/닫기. 입력 후 Enter, 닫기는 Esc
- F2                    상태 오버레이 켜기/끄기(오른쪽 아래)

■ 명령
| 명령 | 하는 일 | 예 |
|---|---|---|
| help | 명령 목록 | help |
| skillset <계열> [강화] | 그 계열에서 지금 레벨에 열린 스킬을 모두 배우고 강화 Lv 고정(기본 5), 슬롯 앞자리에 배치. 계열: fire frost storm earth shadow alchemy time 등 | skillset fire 5 |
| stage <보스> | 보스 스테이지 바로 플레이: 권장 레벨·대표 장비/스킬·앞선 진행(보스 처치·퍼즐·성당 횃불)을 맞추고 보스방 앞으로. 보스: lt1 boss1 lt2 boss2 lt3 boss3 boss4 (별칭 1~4, spore golem priest final) | stage priest |
| new | 새 게임 시작(타이틀에서도 가능, 테스트 저장 공간) | new |
| seed [n] | 시드 확인 / 지정. 같은 시드 + 같은 조작 = 같은 드롭 | seed 42 |
| go <맵> [표식] | 맵 이동. 맵: town forest volcano cathedral d1 d2 d3 d1b d2b d3b distillery | go volcano |
| boss | 현재 지역 군주방 보스 앞으로 이동(퍼즐 봉인이 남아 있으면 보스가 깨어나지 않음) | boss |
| lv <n> | 레벨 설정(1~80), 체력·마력 가득 | lv 45 |
| give <아이템> [개수] | 아이템 지급(아이템 id) | give catalyst 5 |
| gold <n> | 골드 설정 | gold 5000 |
| tier <스킬> <0~3> | 스킬 티어(연금 승급) 직접 지정. 강화 단계가 낮으면 잠듦(적용 안 됨) | tier ember 3 |
| reward | 받지 않은 레벨 마일스톤 보상(10레벨마다 결정 원석·촉매·결정 힌트) 즉시 지급. lv 명령은 보상을 주지 않음 | lv 35 → reward |
| heal | 체력·마력 가득 | heal |
| god | 무적 켜기/끄기 | god |
| ov | 오버레이 켜기/끄기(F2와 같음) | ov |
| log | 플레이 로그를 JSON 파일로 내려받기(시전·피해·회복·보호막·버프·상태이상·마력·피격·페이즈 상세, 스키마 docs/balance/log-queries.md) | log |
| logclear | 플레이 로그 비우기(실측 구간 시작 전에) | logclear |
| q <쿼리|list> [전투번호] | 지금 로그로 쿼리를 돌려 명령 창에 표 출력. list = 쿼리 목록 + 보스전 번호. Q_ 생략·소문자 가능. 전투번호를 주면 그 보스전만. 쿼리: Q_SKILL_CASTS Q_SKILL_DMG Q_ELEM_DMG Q_HEAL_BY_SRC Q_SHIELD Q_BUFF_UPTIME Q_STATUS Q_MANA Q_HIT_SRC Q_HIT_GAP Q_NET_DMG Q_TTK Q_PHASE | q Q_SKILL_DMG · q hit_gap 0 |

- 주소 끝에 ?seed=99 를 붙여도 시드가 고정된다(브라우저로 index.dev.html을 열 때).

■ 자주 쓰는 아이템 id
- 물약: hp_potion mp_potion hp_potion2 mp_potion2 hp_elixir mana_elixir mana_mist rage_potion
- 재료: herb water glowshroom slime_gel bat_wing hard_shell ember_dust ghost_ess catalyst
- 보스 재료: spore_core lava_heart shadow_gem
- 스킬 결정(티어): crystal_ore crystal_1 crystal_2 crystal_3

■ 상태 오버레이(F2)에 보이는 것
- 시드 · 난수 사용 횟수 · 무적 여부
- 맵·좌표 · 레벨·경험치 · 골드
- 공격·방어·체력·마력·속도, 장비와 강화 단계
- 가까운 적 3마리(종류, ★엘리트, AI 상태, 거리, 체력)
- 최근 판정 6개(드롭 확률 p와 굴린 값 r, 망각 재료, 낚시)

■ 테스트 요령
- 보스 난이도 실측: stage priest → (계열 고정이면 skillset fire 5) → logclear → 명령 없이 싸우기 → q Q_SKILL_DMG · q Q_NET_DMG 로 바로 확인 → log → node tools/calibrate.mjs <파일> --out 분석서.md (쿼리별 표 + 요약 + 보정 제안)
- 투자 흐름: new → gold 9999 → give glowshroom 10 → (군주 처치 상태가 필요) 장로 오르반에게 말 걸기
- 보스 체감: lv 25 → boss (숲 군주). 실측은 개발 명령 없이 플레이한 구간으로
- 티어 흐름: lv 35 → reward → K에서 불씨탄 Lv3까지 투자 → give glowshroom 3 · give ember_dust 1 · gold 500 → 솥에서 원석+빛버섯+물(흐린 결정), 흐린 결정+원석+불씨 가루(맑은 결정) → K 카드 [승급] → 슬롯 오른쪽 아래 Ⅰ·Ⅱ 배지
- 버그를 만나면: seed 로 시드를 확인해 적어 두기 → 같은 시드로 다시 재현
- 플레이 로그 보정: 명령 없이 한 구간 플레이 → log → 개발 폴더에서
  node tools/calibrate.mjs <내려받은 파일>

■ 개발 명령 히스토리
| 버전 | 변경 |
|---|---|
| v3.2.0 | 개발 빌드 도입. 명령 창(`) · 오버레이(F2) · seed go boss lv give gold heal god ov new · 주소 ?seed= |
| v3.2.1 | log · logclear 추가(보스전 시간·피격·사망·레벨업 기록 → JSON 내보내기) · new 를 타이틀 화면에서도 쓸 수 있게 |
| v3.3.1 | 명령 변경 없음 · 이 안내 메모를 테스트 빌드마다 바탕화면에 자동 갱신 |
| v3.3.x (스킬 티어) | tier · reward 추가(스킬 티어 연금 승급·레벨 마일스톤 보상 확인용) |
| v3.4.1 | skillset 추가(계열 고정 세트 실측용) |
| 다음 버전(작업 중) | q 추가(플레이 로그 쿼리 13종, 분석서·이름표와 같은 함수) · log 기록 상세화(시전·피해·회복·보호막·버프·상태이상·마력·페이즈) · logclear가 최대치 표본도 다시 남김 |
| v3.4.0 | stage 추가(보스 스테이지 바로 플레이 — 그림자 사제 난이도 등 실측 후 확정용) |
