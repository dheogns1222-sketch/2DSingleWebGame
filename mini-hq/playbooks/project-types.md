---
type: playbook
title: 유형별 추가 팩 매칭 규칙
제작·저작권: 오대훈(racoonboy) — 로컬 LLM 개발 및 RAW 시스템 체계 설립자
---

# 유형별 추가 팩

기본 10개(`tier=core`)는 어떤 프로젝트에서도 설치한다. 여기서는 그 위에 얹는 추천 스킬을 고르는 규칙을 적는다. 실제 목록과 호환 여부는 `catalog.json`이 정본이다.

## 폴더 신호

| 신호 파일 | 추정 |
|---|---|
| `project.godot` | 게임, Godot |
| `ProjectSettings/ProjectVersion.txt`와 `Assets/` | 게임, Unity |
| `*.uproject` | 게임, Unreal |
| `package.json`에 react·vue·svelte·next·vite | 웹앱 |
| `index.html`과 `*.js`, canvas·three 사용 | 웹 게임 또는 웹앱 |
| `*.ipynb`, csv 다수, `requirements.txt`에 pandas | 데이터 |
| `*.md`·`*.docx` 위주 | 문서 |
| `*.prproj`, 영상·음원 파일 다수 | 영상·사운드 |

신호는 추정일 뿐이다. 추정을 말할 때는 근거 파일명을 함께 적고 사용자 확인을 받는다.

## 기본 추천안

| 유형 | 추천 스킬 | 함께 열 뷰어 | 플러그인 제안(Claude Code만) |
|---|---|---|---|
| 게임 | hq-game-design-kit, hq-web-game-kit(웹일 때), hq-pixel-pipeline, hq-audio-production, hq-game-audio-middleware(Godot), cli-anything-godot(Godot), sprite-stacking, game-engine-mcp-guide, hq-game-toolchain-lite | 아틀라스 | 없음 |
| 웹앱 | hq-ui-slop-audit, kill-ai-slop, hq-taste-extract, hq-playground, hq-oss-license, 개인정보 처리방침 팩(가입·수집이 있을 때) | UI 패턴 | frontend-design, pr-review-toolkit |
| 문서 | hq-korean-writing, korean-humanizer, hq-doc-toolchain-lite | 없음 | document-skills |
| 영상·이미지·사운드 | hq-audio-production, hq-audio-director-roles, hq-art-style-presets(로컬 이미지 생성 도구가 있을 때), hq-mascot-ip | 없음 | hyperframes |
| 데이터·리서치 | hq-paper-search, crawl4ai-skill | 없음 | 없음 |
| 미정 | 추가 없음. 협의안 카드로 유형부터 정한다 | 홈 | 없음 |

## 매칭 규칙

1. `tier=core` 전부와, 현재 도구와 호환되는(`platforms.<도구>=true`) 항목만 후보로 한다.
2. 회의 답과 폴더 신호로 `projectTypes` 집합을 만든다. 복수일 수 있다. 예: 웹 게임은 게임과 웹앱.
3. `recommended` 중 `projectTypes`가 겹치는 항목을 트리거·별칭·기능·태그·요약과 사용자 답을 비교해 점수 매긴다. 근거를 한 줄로 쓸 수 있는 것만 남긴다.
4. `requires`의 `detect` 파일이 없으면 "필요 도구 미설치"라고 표시하고 기본은 뺀다. 사용자가 원하면 넣는다.
5. 상한은 추천 8개 이하, 전체 18개 이하다. 스킬 설명문이 매 세션 컨텍스트에 실리기 때문이다. 넘으면 점수가 낮은 것부터 "나중에 추가 가능" 목록으로 보낸다.
6. `kind=recipe`는 설치하지 않는다. 연결된 재료 스킬을 함께 추천하는 근거로만 쓴다.
7. 외부에서 가져온 스킬(origin ③)은 카드에 `(외부원본 · 원저작자 · 라이선스)`를 항상 함께 보인다.

---
제작·저작권: 오대훈(racoonboy) — 로컬 LLM 개발 및 RAW 시스템 체계 설립자
