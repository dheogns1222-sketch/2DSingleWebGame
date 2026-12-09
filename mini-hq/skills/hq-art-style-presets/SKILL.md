---
name: hq-art-style-presets
description: 한 장면 설명을 9가지 스타일(FLAT·32-bit·Stylized 3D·16-bit·수채·8-bit·Chibi·Micro pixel·Anime)로 뽑는 HQ 로컬 ComfyUI 프리셋 표 — 스타일별 체크포인트·프롬프트 접두·네거티브·해상도·후처리 규칙, 프롬프트 위생(다의어 지뢰·NEG 다이어트) 준수. "스타일 시안 9개", "같은 캐릭터 여러 화풍", "도트풍/수채풍으로 뽑아줘", "게임 아트 스타일 비교" 요청에 사용. 외부 SaaS 에 프롬프트를 보내지 않는다. Use when producing a multi-style art exploration of one subject with the local ComfyUI checkpoints.
license: CC-BY-NC-4.0
metadata:
  author: 오대훈(racoonboy)
  credit: "제작·저작권: 오대훈(racoonboy) — 로컬 LLM 개발 및 RAW 시스템 체계 설립자"
  version: "1.5.0"
  origin: "②"
---

# HQ 아트 스타일 프리셋 (로컬 ComfyUI)

한 대상(캐릭터·소품·장면)을 **같은 시드·같은 구도**로 9가지 화풍에 통과시켜 비교한다. 외부 서비스에 IP 프롬프트를 보내지 않는다. 실행 환경은 `hq-game-toolchain-lite` §2(ComfyUI 127.0.0.1:8188, 체크포인트 5종).

## 0. 절차
1. 대상 한 줄 + 구도(전신/상반신/소품)를 확정한다. 스타일 사이에서 **바뀌는 것은 스타일 블록뿐**이다.
2. 먼저 `curl 127.0.0.1:8188/system_stats` 로 기동 여부 확인(중복 기동 금지).
3. 시드 하나로 9스타일을 한 배치로 돌린다. 마음에 드는 스타일만 시드를 늘려 확장.
4. `comfyui-image-qa` 게이트로 채점, 탈락 컷만 재생성. **완성 선언은 사용자가 한다.**

## 1. 프롬프트 구조 (고정)
`[품질 접두] + [대상 서술(고정)] + [스타일 블록] + [구도/배경]`
- 대상 서술은 9개 모두 동일 문장. 색 이름은 `ivory`, `tan`, `silver grey` 처럼 오해 없는 단어로.
- 배경은 후처리용으로 `solid green background, chroma key` 를 기본으로 한다(`[Steam] 나의 별아\tools\comfy` 에서 실측된 방식).

## 2. 프롬프트 위생 (필수 — `sd-prompt-hygiene` 요약)
- 다의어 지뢰 회피: muzzle→snout, uniform→even/single-tone, coat(털)→fur/pelt, cream(색)→ivory/tan, glassy→clear/translucent. 전체 표는 babychat-tools 의 `sd-prompt-hygiene`.
- **NEG 는 컷당 표적 2~3항목, 가중 1.5 이하.** 20항목짜리 벽은 화풍 붕괴를 부른다.
- `flat color`, `cel shading` 은 가중치를 붙이지 않는다.
- 실패 시 순서: 단어 점검 → 클린 베이스 + 새 시드 → 색 앵커 추가 → 3회 실패면 인페인트.

## 3. 스타일 표
모델 별칭은 `hq-game-toolchain-lite` 표 기준(wai = waiIllustriousSDXL_v170, indigo = indigoVoidFurryFusedXL_noobaiV33). **아래 접두 문구는 시작점이며 실측 전 초안이다** — 처음 한 번 돌려 확인하고 이 표를 갱신한다.

| # | 스타일 | 권장 체크포인트 | 스타일 블록(POS, 영문 태그) | NEG(2~3개) | 생성 해상도 | 후처리 |
|---|---|---|---|---|---|---|
| 1 | FLAT | wai | `flat color, vector style, simple shapes, clean outline` | `gradient, 3d render` | 1024² | 배경 제거 |
| 2 | 32-bit | wai | `32-bit game sprite, detailed pixel shading, limited palette` | `blurry, smooth gradient` | 1024² | 격자 맞춰 축소(→128~256) |
| 3 | Stylized 3D | wai | `stylized 3d render, soft lighting, smooth materials, toy-like` | `flat color, line art` | 1024² | 배경 제거 |
| 4 | 16-bit | wai | `16-bit sprite, snes style, limited palette, dithering` | `blurry, anti-aliased` | 1024² | 정수 축소 → 팔레트 16~32색 |
| 5 | 수채 | wai | `watercolor, soft wash, paper texture, bleeding edges` | `hard outline, 3d render` | 1024×1024 | 배경 유지 선택 |
| 6 | 8-bit | wai | `8-bit sprite, nes style, very limited palette, blocky` | `smooth, detailed shading` | 1024² | 정수 축소 → 팔레트 4~8색 |
| 7 | Chibi | wai | `chibi, super deformed, big head, small body, cute` | `realistic proportions` | 1024² | 배경 제거 |
| 8 | Micro pixel | wai | `tiny pixel art, 32x32 sprite look, chunky pixels, minimal detail` | `smooth, high detail` | 1024² | 1/16 정수 축소 → 32px |
| 9 | Anime | wai 또는 indigo(동물) | `anime style, cel shading, clean lineart` | `3d render, sketch` | 1024×1024 | 배경 제거 |

해상도 규칙: SDXL 계열은 **1024 근처 정사각**이 기본. 세로형이면 832×1216 정도까지. 생성 해상도로 도트 크기를 정하지 말고 후처리 축소로 정한다(→ `hq-pixel-pipeline`).

## 4. 도트 계열(2·4·6·8)의 한계
확산 모델은 진짜 도트 격자를 못 그린다. 결과물은 "도트 느낌의 큰 이미지"다. 최종 게임용은 **정수 축소 + 팔레트 양자화**를 거쳐야 하고, 정밀한 도트가 필요하면 사내 도트 라이브러리를 먼저 검색한다(생성 전 중복 검색).

## 5. 산출물 정리
- 폴더: `<프로젝트>\art\style_probe\<날짜>_<대상>\` 에 `01_flat.png … 09_anime.png` + `prompt.json`(시드·체크포인트·POS/NEG·모델 파일명).
- 비교용 컨택트 시트 1장(3×3)을 만들어 사용자에게 보인다. 선택된 스타일은 프로젝트 `ART_DIRECTION.md` 에 고정한다.
- 세계관마다 화풍을 고정하는 규칙(artstyle-lock)을 따른다: 한 프로젝트 안에서 스타일을 섞지 않는다.

---
제작·저작권: 오대훈(racoonboy) — 로컬 LLM 개발 및 RAW 시스템 체계 설립자
