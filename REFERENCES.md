# 2D 웹 게임 — 레퍼런스 & 준비 현황 (2026-12-02)

## 링크
- 강의 슬라이드: 「02 바이브 코딩으로 2D 웹 게임 만들기」 (Google Slides, 21장)
- VARCO 플로우(이번 프로젝트 전용): https://3d.varco.ai/flow/200ae46b-19c4-48ed-9e4f-9b79a8dd0341
- 예시 게임 1: https://starlight-guardian-dmxk.onrender.com/
- 예시 게임 2: https://wild-plate-shooter.onrender.com/
- 업로드 저장소: https://github.com/dheogns1222-sketch/NC-AI_NewDeal (로컬 = `D:\K_뉴딜_NC AI 교육\작업 히스토리`)

## 강의 핵심 (슬라이드 요약)
- 결과물: **index.html 1개 + 이미지 3장**(player / enemy / background.png). 코드는 Claude, 그림은 VARCO.
- 원칙: 도형으로 먼저 움직이게 → 이미지는 나중 / 한 번에 하나씩 요청 / 구체적으로 말하기.
- 게임 고르기 예: 떨어지는 것 피하기(추천)·받기·두더지 잡기·점프 러너·날개짓 통과하기.
- 한 문장 기획: "[주인공]이 [피할 것]을 피하는 [장소] 게임" → 세 단어가 그대로 VARCO 이미지 3장.
- VARCO 프롬프트 요령: 같은 스타일 문구 반복, 캐릭터는 단색 배경 1개만, 배경은 게임 톤에 맞추기. 파일명 영어 소문자.
- 선택: VARCO Sound로 bgm.mp3 / hit.mp3 / score.mp3 (첫 입력 뒤 재생).
- 꾸미기: 점수 → 난이도 상승 → 다시 시작 → 최고 점수.
- 배포: GitHub push → Render Static Site (Build 비움, Publish `.`). 주의: 파일명 대소문자, index.html 루트, LFS 금지.

## 예시 게임 분석
| | 별빛 수호자 | Wild Plate Shooter |
|---|---|---|
| 장르 | 세로 스크롤 슈팅(4스테이지+보스) | 클레이(접시) 사격 |
| 해상도 | 720×1280 세로, 화면에 맞춰 스케일 | 450×800 세로 |
| 구조 | 단일 index.html, 이미지 base64 내장(`window.EMBED`), BGM만 assets/sounds | Vite+React 빌드, Supabase 리더보드 |
| 이미지 | 12장: 플레이어96·적64/64/128·보스400·탄2·폭발시트·파워업·배경3 (배경 상하반전 루프, hue-rotate로 스테이지 재활용) | 7장: 배경·카우보이 idle/shoot·타깃·시작/게임오버 화면·스킬 |
| 공통 | CONFIG 상수로 수치 조정, 픽셀/레트로 폰트, 타이틀→플레이→게임오버, 최고점수, 사운드 토글 |

→ 시사점: 세로형(모바일 겸용) 캔버스, 크기 명시한 스프라이트(64/96/128), 배경은 이어붙이기 가능한 한 장. 기본 과제는 이미지 3장이지만 확장하면 10장 안팎.

## 적용한 스킬 (`.claude/skills/`, 원장에서 복사)
karpathy-guidelines · kill-ai-slop · ui-ux-pro-max · hq-game-toolchain(ComfyUI 대안) · hq-design-reference(팔레트·이미지 프롬프트 8슬롯) · output-quality-rubrics(브라우저 실측 검증) · grilling(기획 검증) · ip-as-logo(마스코트) · sound-engineer-erichowens · korean-humanizer

## VARCO 2D 이미지 플로우 — 노드 구성안 (로그인 후 적용)
텍스트 프롬프트(공통 스타일 문구) → 이미지 생성(2D) ×3 분기 [player / enemy / background] → 출력(PNG). 3D 변환 노드는 연결하지 않음.
아이디어 확정 후 프롬프트를 채워 넣는다.
