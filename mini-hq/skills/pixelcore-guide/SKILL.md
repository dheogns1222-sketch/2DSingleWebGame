---
name: pixelcore-guide
description: 코딩 에이전트용 도트 렌더 스킬 pixelcore(xikhar/pixelcore, MIT)의 설치·사용 안내 — 코드로 도트 일러스트·루프 애니·UI·포스터를 결정적으로 렌더. 코드는 이 폴더에 없다. "도트 애니 만들어줘", "픽셀아트 루프", "코드로 도트", "조명 있는 도트", "pixelcore" 요청에 사용. Use when pixel art should be rendered deterministically by code (no ComfyUI); install only by the owner's own command.
---

# pixelcore 안내 (우리 안내문 — 외부 코드 미포함)

- 원저작자: xikhar(pixelcore). 라이선스 MIT. 큐레이션·편집: 오대훈(racoonboy). 확인일 2026-12-08.
- 재배포: 가능(MIT, 저작권 표기 유지). 그래도 우리는 번들하지 않고 안내만 한다.

## 하는 일
깊이 평면·표면·조명·모션 연산자로 프레임을 구성해 도트 이미지·루프 애니를 코드로 렌더한다. 번들 WebGL2 엔진이 조명을 계산하고 Node 도구가 계획·캡처·녹화·검사를 맡는다. 게임·정지화·포스터·UI·캐릭터 애니메이션용.

## 언제 쓰나 / 쓰지 말 때
| 맞음 | 안 맞음 |
|---|---|
| ComfyUI 없이 도트를 결정적으로 렌더, 루프 애니, 조명 있는 도트 | 엔진 임포트 규격 설정 → `hq-pixel-pipeline`(정본) |
| 코드 기반 반복 가능한 산출 | AI 이미지 생성 → `hq-art-style-presets`, 이펙트 시트 소스 → `leira-pixelfx-guide` |

## 설치 (사용자가 직접 실행 — AI 자동 실행 금지)
```
npx skills add xikhar/pixelcore -a claude-code
```
- 선결: Node 22+, Chrome/Chromium 헤드리스(**반드시 창 없이** — 터미널 창 금지 규칙), ffmpeg는 선택.
- 프로젝트 오너 승인 없이 npx를 실행하지 않는다. 설치 형태는 스킬 폴더(`skills/pixelcore/`) 복사 방식도 있다.

## 보안 주의
- `record`·`serve`·`harness` 스크립트의 네트워크 접근 여부가 README에 없다 → **설치 전 소스를 직접 점검**한다.
- 로그인 불필요. Codex 호환은 README에 없음(미확인).

## 쓴 뒤 점검
산출 시트는 `hq-pixel-pipeline`의 필터 없음·정수 배율·16 단위 규칙을 통과해야 한다.

## 사내 연결
`hq-pixel-pipeline` · `sprite-stacking` · `hq-art-style-presets` · `hq-iso-sprite-sheet` · `leira-pixelfx-guide`
