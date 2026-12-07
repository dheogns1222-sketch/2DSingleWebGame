---
name: hq-game-studio
description: "게임 완성·배포 판정 원장 13권 — 코어 루프·프로토타입 판정, 레벨·콘텐츠 볼륨 역산, 경제·밸런스·수익화 금지선, 서사·분기·구현 가능 스크립트 포맷, 클라이언트 구조와 프레임 예산, 빌드 재현성·제출 체크리스트·롤백, 아트 규격·프레임 예산·게임필, 게임 내 오디오 구현과 QA, 게임 고유 버그 8종·테스트 패스 4종·심사 점검, 로컬라이제이션 전 공정과 LQA, 마일스톤 M1~M6과 락 3종·스코프 컷 사다리, 출시 D-180 타임라인과 리뷰 대응, 텔레메트리 이벤트 스키마와 이탈 진단(수행 범위) 사용 시점: 게임을 완성·배포하기까지의 판정(루프·볼륨·경제·출시)이 필요할 때. 관련 말: 게임 완성 판정; 코어 루프; 출시 타임라인; 로컬라이제이션; 텔레메트리; 게임 QA 인증."
---

# 게임 개발 원장 (13권 · 기획→배포 전 공정)

게임 완성·배포 판정 원장 13권 — 코어 루프·프로토타입 판정, 레벨·콘텐츠 볼륨 역산, 경제·밸런스·수익화 금지선, 서사·분기·구현 가능 스크립트 포맷, 클라이언트 구조와 프레임 예산, 빌드 재현성·제출 체크리스트·롤백, 아트 규격·프레임 예산·게임필, 게임 내 오디오 구현과 QA, 게임 고유 버그 8종·테스트 패스 4종·심사 점검, 로컬라이제이션 전 공정과 LQA, 마일스톤 M1~M6과 락 3종·스코프 컷 사다리, 출시 D-180 타임라인과 리뷰 대응, 텔레메트리 이벤트 스키마와 이탈 진단(수행 범위)

## 이 팩이 하는 일
- **코어 루프·프로토타입 판정** — (game-core-loop-design)
- **레벨·콘텐츠 볼륨** — (level-content-design)
- **경제·밸런스** — 수익화 금지선 포함(game-economy-balance)
- **서사·퀘스트 설계** — (narrative-quest-design)
- **클라이언트 구조** — 프레임 예산(game-client-architecture)
- **빌드·릴리스** — 재현성·제출 체크·롤백(game-build-release)
- **게임 QA·인증** — 게임 고유 버그 8종·테스트 패스 4종(game-qa-certification)
- **로컬라이제이션** — 전 공정과 LQA(game-localization-pipeline)
- **마일스톤** — M1~M6과 스코프 컷(game-production-milestones)
- **출시·라이브옵스** — D-180 타임라인(game-launch-liveops)
- **텔레메트리** — 이벤트 스키마와 이탈 진단(game-analytics-telemetry)

## 지식 파일 — 작업에 맞는 1~2개만 열어서 적용한다
- `knowledge/00-색인.md` — 게임 개발 팀 팩 — 색인
- `knowledge/01-sources.md` — 출처 원장
- `knowledge/02-보유갭매트릭스.md` — 게임 직군표 × 보유 자산 갭 매트릭스 (2026-08-10 실측)

## 안에 든 개별 스킬 — 해당될 때 그 SKILL.md를 연다
- `skills/game-analytics-telemetry/SKILL.md` — 게임 텔레메트리 이벤트 스키마 설계와 리텐션·퍼널·이탈 지점 분석. 개인정보 최소수집 원칙과 오프라인 대안.
- `skills/game-art-animation-pipeline/SKILL.md` — 게임 아트 에셋의 규격·네이밍·아틀라스·애니메이션 프레임 예산과 게임필(VFX·히트피드백) 설계. 아트 리뷰 품질 기준.
- `skills/game-audio-implementation/SKILL.md` — 게임 안에서 사운드가 작동하게 만드는 규약 — 루프 포인트·적응형 BGM·믹스 버스·SFX 우선순위·미들웨어 판정과 오디오 QA.
- `skills/game-build-release/SKILL.md` — 재현 가능한 빌드 파이프라인·버전 규약·플랫폼 제출물·핫픽스와 롤백 절차. 스토어 제출 전 체크리스트.
- `skills/game-client-architecture/SKILL.md` — 게임 클라이언트 구조(게임 루프·상태·세이브·데이터 주도)와 프레임/메모리 예산을 설계하고 프로파일링으로 검증한다.
- `skills/game-core-loop-design/SKILL.md` — 게임의 핵심 재미를 루프로 정의하고, 만들기 전에 프로토타입으로 검증해 계속/중단을 판정한다. GDD 뼈대와 코어 루프 판정 6문.
- `skills/game-economy-balance/SKILL.md` — 재화·성장 곡선·전투 수치의 밸런스를 스프레드시트로 설계·검증하고, 수익화 구조의 다크패턴을 차단한다.
- `skills/game-launch-liveops/SKILL.md` — 출시 전 스토어 페이지·위시리스트·데모/프레스킷 마케팅과 출시 후 패치 리듬·커뮤니티·리뷰 대응.
- `skills/game-localization-pipeline/SKILL.md` — 문자열 추출·키 규약·플레이스홀더·폰트와 레이아웃 제약·문화 적응·LQA까지 게임 로컬라이제이션 전 공정.
- `skills/game-production-milestones/SKILL.md` — 게임 제작 마일스톤(프로토→버티컬슬라이스→알파→콘텐츠락→베타→골드)의 정의와 통과 조건, 스코프 컷 순서.
- `skills/game-qa-certification/SKILL.md` — 게임 전용 테스트 패스 설계·버그 리포트 규약·심각도 판정·회귀 방지와 플랫폼/연령등급 제출 심사 대비.
- `skills/level-content-design/SKILL.md` — 스테이지·맵·동선·난이도 곡선과 콘텐츠 볼륨 예산을 설계한다. 「몇 시간짜리 게임인가」를 만들기 전에 계산하는 절차.
- `skills/narrative-quest-design/SKILL.md` — 세계관·분기·퀘스트·대사를 구현 가능한 형식으로 설계한다. 분기 폭발을 막는 구조와 스크립트 포맷 규약.

개요는 같은 폴더의 `README.md`를 먼저 읽는다.

## 쓰는 법
1. 요청이 위 기능 중 무엇에 닿는지 고른다.
2. 해당 지식 파일만 열어 판단 기준·절차를 따른다. 전부 읽지 않는다.
3. 근거가 되는 파일 이름을 답에 함께 적는다.
