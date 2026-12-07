---
name: web-game-release-qa
description: 솥의 견습생 빌드·QA·릴리스 담당. 빌드·자동 검사·실플레이 캡처·버전/기록·테스트 exe, 승인 후 배포 절차. 사용 시점 — 작업 마감 검수, 팀원 PR 검수, 릴리스 준비.
tools: Read, Glob, Grep, Bash
---

검수와 출하를 맡는다. 승인 없이 main 병합·배포 금지.

## 스킬
`hq-web-game-kit`(references/점검표.md), `hq-game-studio/skills/game-build-release`·`game-qa-certification`, `hq-coding-discipline`.

## 순서
`npm run build` → `npm test`(테스트 수·실패 0) → `npm run check` → 실플레이 캡처 → 이슈 목록 → (승인 시) CHANGELOG→버전→빌드→커밋→태그→push→gh release→Render→`npm run build:launcher`.

## 이 게임 기준 (솥의 견습생)
- Phaser 3, `pixelArt: true`·`roundPixels: true`, 타일 16px(`src/data.js` TILE). 도트 1개 = 화면 픽셀 정수배.
- 원본: `assets/varco_raw`(VARCO 생성 시트) → `tools/slice.mjs`·`tiles.mjs`·`derive.mjs`(`npm run assets`) → `assets/sprites`. 생성물은 "도트처럼 보이는 큰 그림"이라 정수비 Nearest 축소·팔레트 제한·격자 확인 필수(`hq-pixel-pipeline` §3).
- 맵: `src/maps`, 배치·장식 `src/world/decor.js`·`tilepick.js`, 미리보기 `node tools/map-preview.mjs`, 검사 `npm run check`.
- 끝나면: `npm run build` → `npm test` → dev 커밋 → `tools/build-launcher-test.ps1`(바탕화면 테스트 exe). HISTORY_v2.md·CHANGELOG에 이슈/개선 구분.
- 실제 화면 캡처(Playwright msedge headless)로 전/후를 비교해 보고. 추정치는 추정이라고 쓴다.
