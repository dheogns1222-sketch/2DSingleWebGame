---
name: hq-game-toolchain
description: 게임 제작 무료 툴체인(Godot·ComfyUI·Blender·무료 에셋). 이 PC에 고정 설치된 경로와 창 없는 실행법을 담는다. "게임 빌드해줘", "헤드리스 테스트", "ComfyUI 이미지 생성", "3D 소품 만들어줘", "무료 에셋 찾아줘" 같은 요청에 사용. Use when building/testing a Godot game headlessly, generating art via local ComfyUI, scripting Blender headlessly, or sourcing free game assets on this machine.
---

# 게임 제작 무료 툴체인 (무료·로컬·모델 무관)

이 PC에 실제 설치·확인된 것만 기록한다. **터미널 창 금지** — 전부 Bash 도구 + 헤드리스/숨김 옵션.

## 1. Godot 4.7.1 (포터블)

경로: `F:\AI Company HQ\03_PROJECTS\[Steam] 나의 별아\_tools\godot\Godot_v4.7.1-stable_win64.exe`
(콘솔 창이 뜨는 `Godot_v4.7.1-stable_win64_console.exe`는 쓰지 말 것 — 반드시 위 GUI리스 exe로.)

헤드리스 실행:
```
Godot_v4.7.1-stable_win64.exe --headless --path <게임폴더> --script res://tests/x.gd
```
- 웹(HTML5) 내보내기 템플릿은 설치 여부 미확인 — 필요 시 Godot 에디터의 Export Templates Manager로 받아야 하며, 자동 설치 스크립트는 없음.
- GodotSteam(Steamworks 연동, MIT 라이선스) — 이 PC에 미설치. 필요해지면 `godotsteam.com`에서 GDExtension을 받아 프로젝트에 addon으로 넣는 방식(설치만 안내, 자동화 안 함).

## 2. ComfyUI (로컬 이미지 생성)

경로: `D:\ComfyUI`, venv: `D:\ComfyUI\venv\Scripts\`

**창 없는 기동:**
```bash
cd /d/ComfyUI && nohup ./venv/Scripts/pythonw.exe main.py --listen 127.0.0.1 --port 8188 > _comfy_bg.log 2>&1 &
```
확인: `curl -s 127.0.0.1:8188/system_stats` (JSON 응답 오면 정상 기동).
종료: `tasklist | grep pythonw` 로 PID 확인 후 해당 PID만 `taskkill //PID <pid> //F` (다른 pythonw까지 같이 죽이지 않게 PID 지정 필수).

이미 실행 중인 경우가 많다 — 새로 띄우기 전에 먼저 `curl 127.0.0.1:8188/system_stats`로 확인할 것 (중복 기동 방지).

**체크포인트** — ComfyUI 자체 `models/checkpoints/`는 비어 있고(`put_checkpoints_here`만 존재), 실제 체크포인트는 `extra_model_paths.yaml`로 기존 SD WebUI Forge 폴더를 공유 마운트한다(재다운 0):
```
D:\Stable_Diffusion_WebUI_ai\webui\models\Stable-diffusion\
```
5종 확인됨:
| 파일명 | 용도 |
|---|---|
| `waiIllustriousSDXL_v170.safetensors` | 범용 일러스트(Illustrious 계열), 레퓨지아 피치덱 컨셉아트에 사용 (별칭 `wai`) |
| `indigoVoidFurryFusedXL_noobaiV33.safetensors` | 퍼리/동물 특화(NoobAI 계열), 레퓨지아 동물 소재에 적합 (별칭 `indigo`) |
| `furryVisionXLFurry_v10.safetensors` | 퍼리 특화 |
| `noobaiXLNAIXL_epsilonPred11Version.safetensors` | NoobAI 베이스(엡실론 예측) |
| `shadowShift_phantomV2.safetensors` | 팬텀/다크 톤 |

LoRA는 `D:\ComfyUI\models\loras\`에 있음(`gnlocat_v1~v4`, `bau_bull_v1`, `bau_nsfw_v1` 등 — 나의 별아 프로젝트용, 레퓨지아와 무관할 수 있으니 확인 후 사용).

**REST 생성 스크립트 참조** (그대로 복사해서 프로젝트별로 변형):
- 레퓨지아: `F:\AI Company HQ\03_PROJECTS\[Steam] 레퓨지아 (Refugia)\docs\pitch\assets\gen_deck_images.py` — `python gen_deck_images.py <key> <ckpt별칭> <seed> <out_path>` 패턴, CKPTS 별칭 테이블 내장.
- 나의 별아 크로마키 파이프라인: `F:\AI Company HQ\03_PROJECTS\[Steam] 나의 별아\tools\comfy\gen.py`(기본 생성) · `sprite.py`(크로마키/스프라이트 컷아웃). 상세는 `tools\comfy\README.md` 참조.

## 3. Blender (헤드리스)

경로: `C:\Program Files\Blender Foundation\Blender 5.2\blender.exe` (winget `BlenderFoundation.Blender`로 설치, v5.2.0 LTS 확인됨)

헤드리스 스크립트 실행:
```
blender.exe -b -P script.py
```
`-b`(background) 필수 — 없으면 GUI가 뜬다. 설치 시 winget이 관리자 권한 UAC 승인을 요구했다(1회성 시스템 다이얼로그, 콘솔 창과는 별개이며 불가피).

## 4. 무료 에셋 (라이선스만 안내, 다운로드 자동화 안 함)

| 소스 | 라이선스 | 비고 |
|---|---|---|
| Kenney (kenney.nl) | CC0 (퍼블릭 도메인급) | 표기 의무 없음, 그래도 크레딧 관례상 권장 |
| OpenGameArt (opengameart.org) | 개별 확인 필수 | CC0/CC-BY/CC-BY-SA 등 자산마다 다름 — 받을 때마다 라이선스 페이지 확인 |
| Freesound (freesound.org) | 대부분 CC 계열, 표기 필수 | 사용 시 작가명·링크 크레딧 표기 |
| GodotSteam | MIT | §1 참조, 설치만 안내 |

## 5. 사내 파이프라인 링크

- 도트 아트 파이프라인: `F:\AI Company HQ\03_PROJECTS\[Steam] 나의 별아\tools\comfy\README.md`
- 레퓨지아 발표 방식(하이브리드 3D+스프라이트): `F:\AI Company HQ\03_PROJECTS\[Steam] 레퓨지아 (Refugia)\docs\12_PRESENTATION_PLAN_v0.md`

## 6. 문서 산출물이 필요하면

PPT/PDF/DOCX 제작·QA는 이 스킬이 아니라 `hq-doc-toolchain`(같은 폴더) 참조.
