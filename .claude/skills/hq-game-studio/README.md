# 게임 개발 팀 팩 (hq-game-studio) v1 — 2026-08-10

게임을 **기획 → 개발 → 아트 → 사운드 → QA → 로컬라이제이션 → 마케팅 → 배포**까지
완주시키기 위한 직군별 전문 스킬북 13권 + 팀 편성안 + 창설/등재 매니페스트.

## 왜 만들었나

실측 결과 자산실 정본 **84종 중 게임 직군 전용은 0건**이었다.
`game-dev-studio` 플러그인 18인은 평균 67행짜리 **역할 프롬프트 + 출력 서식**이라
"무엇을 출력할지"는 알아도 **"무엇을 통과로 볼지"** 가 없었다. 그 판정 기준을 채운다.

## 구조

```
게임개발팀팩/
├── _manifest.json                팩 매니페스트(hq-* 팩 형식) · recommendedEquip 15자리
├── knowledge/
│   ├── 00-색인.md                13권 색인 · 순서 의존 · 다른 정본 위임표
│   ├── 01-sources.md             출처 귀속 · 사내 근거 · 🔴 확인하지 않은 것
│   └── 02-보유갭매트릭스.md       직군표 70여 직책 × 보유 자산 실측 매핑
├── skills/                       13권 (각 SKILL.md)
└── registration/
    ├── 등재매니페스트.md          assets.yaml 등재 블록(정본 1 + 인스턴스 24) · 이전 절차
    ├── 팀편성안.md                18인 매핑 · 스쿼드 15자리 · 채용 갭 7 · 결재선
    └── 창설매니페스트.yaml        8단계 파이프라인 · 게이트 7 · 스쿼드 · 채용 제안
```

## 13권

| # | id | 축 |
|---|---|---|
| 1 | game-core-loop-design | 기획 — 코어 루프·프로토타입 판정 |
| 2 | level-content-design | 기획 — 레벨·콘텐츠 볼륨 |
| 3 | game-economy-balance | 기획 — 경제·밸런스·수익화 |
| 4 | narrative-quest-design | 기획 — 서사·퀘스트·스크립트 |
| 5 | game-client-architecture | 개발 — 구조·세이브·성능 예산 |
| 6 | game-build-release | 개발 — 빌드·버전·제출·롤백 |
| 7 | game-art-animation-pipeline | 아트 — 규격·애니·게임필 |
| 8 | game-audio-implementation | 사운드 — 게임 내 구현·오디오 QA |
| 9 | game-qa-certification | QA — 테스트 패스·심사 점검 |
| 10 | game-localization-pipeline | 로컬라이제이션 — 전 공정·LQA |
| 11 | game-production-milestones | 프로덕션 — M1~M6·락·스코프 컷 |
| 12 | game-launch-liveops | 마케팅 — 출시·라이브옵스·커뮤니티 |
| 13 | game-analytics-telemetry | 애널리틱스 — 텔레메트리·이탈 진단 |

## 🔴 이 배치가 하지 않은 것

```
· assets.yaml · org.yaml · roster.yaml · squads.yaml · pipelines.yaml — 전부 미수정
· 라이브 서버(8899 · 8902) 미접촉 · git 미조작 · 외부 발신 0
· 창설 실행 안 함 (매니페스트까지)
· 기존 정본과 겹치는 축은 재저작하지 않았다 — knowledge/00 위임표 참조
```

## 다음 단계

1. `registration/등재매니페스트.md` §0 조건 확인 → §2·§3 블록을 `assets.yaml` 에 등재
2. (선택) §4 이전 — `data/skill_packs/hq-game-studio/` 로 복사해 3단 색인에 편입
