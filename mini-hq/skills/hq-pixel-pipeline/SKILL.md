---
name: hq-pixel-pipeline
description: 도트(픽셀아트) 스프라이트를 게임 엔진에 올릴 때의 HQ 표준 설정 — 필터 없음(Nearest/Point), 무손실·무압축, 해상도·단위 16 정수배 통일, 픽셀 스냅, 정수 배율 확대. Godot 4(사내 기본)와 Unity 대응값을 한 표로, 사내 도트 라이브러리(512px)·아이소 시트·sprite-stacking 연결 포함. "도트가 흐려져", "도트 임포트 설정", "픽셀 퍼펙트", "PPU", "도트 자산 크기 맞춰줘", "512px 도트를 게임용으로" 요청에 사용. Use when importing or scaling pixel-art sprites in Godot/Unity and avoiding blur, shimmer, and mixed pixel sizes.
license: CC-BY-NC-4.0
metadata:
  author: 오대훈(racoonboy)
  credit: "제작·저작권: 오대훈(racoonboy) — 로컬 LLM 개발 및 RAW 시스템 체계 설립자"
  version: "1.5.0"
  origin: "②"
---

# HQ 도트 파이프라인 표준

도트가 흐리거나 떨리거나 칸 크기가 제각각이면 거의 항상 아래 다섯 중 하나가 틀린 것이다. 순서대로 점검한다.

## 1. 다섯 원칙
1. **필터 없음** — 확대·축소 시 보간하지 않는다(가장 가까운 점).
2. **무손실** — 압축으로 색이 번지지 않게 한다. 밉맵 끔.
3. **단위 통일** — 한 프로젝트 안에서 "도트 1개 = 화면 N픽셀"이 모든 자산에서 같다. 타일/스프라이트 해상도는 16 또는 32 의 배수로 정한다.
4. **정수 위치·정수 배율** — 위치를 도트 격자에 스냅하고, 창 확대는 정수배(2×, 3×, 4×)만.
5. **한 캔버스 한 해상도** — 기준 해상도(예: 480×270)를 정하고, 그 위에서만 그린다. 회전·비정수 스케일로 도트 크기를 섞지 않는다.

## 2. 엔진별 대응표
| 원칙 | Godot 4 (사내 기본) | Unity |
|---|---|---|
| 필터 없음 | 프로젝트 설정 `rendering/textures/canvas_textures/default_texture_filter = Nearest`(값 0). 개별 노드는 `texture_filter = Nearest` | 텍스처 Filter Mode = Point (no filter) |
| 무손실 | 임포트 탭 `Compress > Mode = Lossless`, `Mipmaps > Generate = off` | Compression = None, Generate Mip Maps 끔 |
| 단위 통일 | 에셋 해상도를 16/32 단위로 통일(엔진에 PPU 개념 없음 → 타일 크기로 대체) | Pixels Per Unit = 16(또는 프로젝트 단일값) |
| 정수 위치 | `rendering/2d/snap/snap_2d_transforms_to_pixel = true`, `snap_2d_vertices_to_pixel = true` | Pixel Perfect Camera 컴포넌트(Assets PPU = 위 값, 기준 해상도 입력) |
| 정수 배율 | `display/window/stretch/mode = viewport`, `aspect = keep`, `scale_mode = integer` | Pixel Perfect Camera 의 Upscale Render Texture / Crop Frame 옵션 |

실사례(나의 별아): 기준 480×270, 창 override 1440×810(3배), stretch viewport + keep + integer, Nearest, 스냅 둘 다 켬. 새 도트 프로젝트는 이 값으로 시작하고 해상도만 바꾼다. (설정 파일은 `game/project.godot`.)

## 3. 사내 자산 연결
- **도트 라이브러리**(`06_ASSETS\도트 그래픽`, 18,469개, 512×512): 폴더 전체 스캔 금지, `_catalog/index.json` 으로 검색. 512px 원본은 게임 기준 해상도보다 크다 → 정수 비율(512→64 는 1/8, →32 는 1/16)로 **Nearest 축소**한 뒤 팔레트를 제한한다. 비정수 비율이나 Lanczos/Bicubic 축소는 쓰지 않는다(번짐).
- **아이소 시트**(`hq-iso-sprite-sheet`): 2048 시트를 칸 분할한 뒤 같은 정수 축소 규칙을 적용한다. 칸마다 축소 비율이 달라지면 안 된다.
- **sprite-stacking**: 4방향 뷰를 입체 슬라이스로 만들 때 입력 뷰도 같은 도트 단위로 맞춘다. 엔진 연동은 해당 스킬의 `references/engines.md`.
- **ComfyUI 로 만든 그림**(`hq-art-style-presets` 의 Micro pixel·8-bit·16-bit): 생성물은 "도트처럼 보이는 큰 이미지"라서 격자가 어긋난다. 축소 → 팔레트 양자화 → 크로마키 제거(`[Steam] 나의 별아\tools\comfy\sprite.py` 방식) 순으로 후처리하고 격자 정렬을 눈으로 확인한다.

## 4. 점검 루틴 (임포트 직후 30초)
1. 게임 화면을 2배·3배로 캡처했을 때 같은 도트가 같은 크기인가.
2. 캐릭터를 천천히 움직일 때 가장자리가 반짝이거나 한 픽셀씩 튀지 않는가(스냅 확인).
3. 모서리에 연한 테두리(보간 흔적)가 없는가 → 필터·압축·알파 premultiply 확인.
4. 한 화면에서 자산마다 도트 크기가 다르지 않은가 → 해상도 단위 재확인.
5. 카메라 이동·줌이 정수 단위인가.

## 5. 자주 나는 문제와 원인
| 증상 | 원인 |
|---|---|
| 전체가 뿌옇다 | 필터가 Linear, 또는 비정수 창 배율 |
| 움직일 때 떨린다 | 위치 스냅 꺼짐, 카메라 부동소수 위치 |
| 가장자리에 색 번짐 | 압축(손실), 알파 경계 보간 |
| 자산마다 도트 크기가 다름 | 해상도 단위 불일치, 비정수 스케일 |
| 확대하면 칸 사이 틈 | 타일셋 간격·텍스처 번짐 → 타일 아틀라스에 1px 여백 또는 스냅 |

---
제작·저작권: 오대훈(racoonboy) — 로컬 LLM 개발 및 RAW 시스템 체계 설립자
