# 2DSingleWebGame — 솥의 견습생 (Cauldron Apprentice)
K-뉴딜 NC AI 교육_2D Web game 개인 프로젝트 저장소

견습 연금술사 리나가 말하는 솥 "뭉치"와 함께 마계 3군주를 정화하는 탑다운 액션 RPG. 프로토타입 v0.1.

## 플레이
- 웹: https://cauldron-apprentice.onrender.com/ (Render Static Site)

## 실행
- `index.html` 더블클릭 (모든 코드·이미지가 한 파일에 들어 있음)
- 수정 후 다시 빌드: `npm install` → `npm run build` (로컬 서버: `npm run dev` → http://localhost:5173)

## 조작
메이플스토리식: 방향키 이동 · Ctrl 공격 · A/S/D/F/G/H 스킬 · B 마을 귀환 · Del 물약 · Space 대화/상호작용 · I 가방 · E 장비·프로필 · K 스킬 · U 도감 · M 지도 · Esc 시스템 메뉴 · 출입구는 밟으면 이동 · 마우스로 모든 UI

## 구성
- 마을 1 · 들판 1 · 던전 3(이끼 동굴 / 잿불 광산 / 그림자 성당) · 보스 3(소환형 / 돌진형 / 탄막형)
- 연금술 조합 13종, 도감 ??? → 힌트 → 제작 3단계, 상점, 레벨·장비·스킬 슬롯, 자동 저장
- 설계: [docs/superpowers/specs/2026-12-02-alchemist-design.md](docs/superpowers/specs/2026-12-02-alchemist-design.md)

## 크레딧
- 엔진: Phaser 3 (MIT)
- 이펙트: [pixelfx](https://github.com/patch-gg/pixelfx) (MIT) — `src/vendor/pixelfx/LICENSE`, `NOTICE.md`
- 폰트: [Galmuri](https://github.com/quiple/galmuri)·[Pretendard](https://github.com/orioncactus/pretendard) (SIL OFL 1.1) — `src/vendor/fonts/OFL-*`, 빌드 시 base64 내장
- 그래픽: VARCO(Nano Banana Pro) 생성 스프라이트·타일 시트 → `npm run assets`로 분할 (`assets/sprites/`)

## PC 실행 파일
- `launcher/CauldronApprentice.exe` — index.html을 Edge(없으면 Chrome) 앱 창으로 연다(주소창 없는 단독 창, 전용 저장 공간). 바탕화면 바로가기 "솥의 견습생".
- 다시 만들기: `npm run build:launcher` (package.json 버전으로 exe 빌드 + 바탕화면 바로가기 갱신)

## CREDITS
- 오디오: Sonniss GDC Game Audio Bundle (royalty-free)에서 가공한 효과음·배경음 (`assets/audio/`, 가공 스크립트 `tools/audio-process.sh`). 원본 팩은 저장소에 포함하지 않음.
