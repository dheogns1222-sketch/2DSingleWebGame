---
name: game-art-animation-pipeline
description: 게임 아트 에셋의 규격·네이밍·아틀라스·애니메이션 프레임 예산과 게임필(VFX·히트피드백) 설계. 아트 리뷰 품질 기준.
domain: hq-game-studio
subdomain: art
tags: [아트파이프라인, 스프라이트, 아틀라스, 네이밍, 애니메이션, VFX, 게임필, 테크니컬아트]
version: '1.0'
author: ai-company-hq
license: internal
---

# Skill: 게임 아트 · 애니메이션 파이프라인 (Art & Animation Pipeline)

## 역할
그림을 **게임에 들어가는 규격품**으로 만든다. 아트 「스타일」이 아니라 아트 「규격·흐름·검수」다.
스타일·색·프롬프트 방향은 기존 정본이 있다 → `hq-design-reference`, `combo-visual-art-v1`,
`babychat-tools`(character-ssot · sd-prompt-hygiene · comfyui-image-qa).

## 🔴 앱 어디서 하나
```
pipelines.yaml   game 템플릿 art 단계(콘텐츠·아트본부)
org.yaml         콘텐츠·아트본부 › 아트팀 — babychat-worldbuilding(리드) · character-bg-artist ·
                 generative-art-lead · prompt-lora-engineer / 영상·모션팀 motion-studio
기존 정본         babychat-tools = 캐릭터 SSOT·프롬프트 위생·생성 이미지 QA (🔴 재저작 금지)
                 hq-design-reference = 팔레트 64색·아이콘 규칙·프롬프트 8슬롯
산출물 위치       03_PROJECTS\<프로젝트>\art\ (작업본) · assets\ (게임이 읽는 규격품)
                 docs\asset-spec.md · asset-list.csv
```

---

## 🟦 12B 판정형 — 아트 규격을 먼저 못 박는 6항목

```
1 기준 해상도·PPU     예: 1920x1080 기준 / 픽셀당 유닛 16  → 🔴 나중에 바꾸면 전 에셋 재작업
2 픽셀 그리드          픽셀아트면 격자 크기 고정, 회전·스케일 정책 명시
3 색 규약              팔레트 고정 여부(→ hq-design-reference colors.md), 알파 처리
4 파일 포맷            원본(psd/kra/aseprite) + 납품(png/webp) 이중 관리
5 피벗·앵커            발밑/중심 등 기준점 통일. 🔴 캐릭터마다 다르면 정렬이 전부 깨진다
6 네이밍               <카테고리>_<대상>_<상태>_<번호>  예: chr_nari_idle_01.png
```
```
🔴 네이밍은 검색·자동화·로컬라이제이션·QA 전부의 전제다. 규칙 없이 시작한 프로젝트는
   에셋 300개 지점에서 반드시 한 번 전면 개명을 겪는다.
```

## 🟦 12B 판정형 — 애니메이션 프레임 예산

| 용도 | 권장 프레임 | 판정 |
|---|---|---|
| 대기(idle) | 2~4 | 적을수록 좋다. 루프 이음새 확인 필수 |
| 이동 | 4~8 | 접지 타이밍이 속도와 맞는가 |
| 공격 | 3구간 필수 | 🔴 예비동작 → 타격 → 후딜. 예비동작이 없으면 반응 불가 |
| 피격 | 1~2 + 정지 | 프레임보다 **히트스톱**이 체감을 만든다 |
| 컷신·연출 | 예산 별도 | 개수를 먼저 정하고 시작한다 |

```
🔴 제작 비용 = 프레임 수 × 캐릭터 수 × 방향 수. 방향 4→8 은 비용 2배다.
   인디는 「방향 축소 + 반전 재사용」이 기본이고, 반전 시 비대칭 요소(무기·상처)를 미리 정한다.
```

## 🟦 12B 판정형 — 게임필(체감) 5요소 (🔴 아트가 아니라 조합이다)

```
1 예비동작(anticipation)   느린 시작이 반응 가능성을 만든다
2 히트스톱                 타격 순간 수 프레임 정지 — 가장 저렴하고 효과 큰 기법
3 화면 흔들림              🔴 과하면 멀미. 진폭·감쇠 상한을 수치로 정한다(접근성 옵션 필수)
4 파티클·잔상              시작·지속·소멸을 다르게. 전부 같은 길이면 싸구려로 보인다
5 사운드 동기              🔴 타격 SFX 가 프레임보다 1프레임이라도 늦으면 둔하게 느껴진다
                          → game-audio-implementation 과 함께 검수한다
```

## 📄 산출물 템플릿 — asset-list.csv + 스펙 문서

```csv
id,category,대상,상태,규격,프레임,담당,원본경로,납품경로,상태,라이선스
chr_nari_idle,character,나리,idle,64x64@16ppu,4,character-bg-artist,art/chr/nari.aseprite,assets/chr/nari_idle.png,done,자체
bg_room_night,background,방,밤,1920x1080,-,generative-art-lead,art/bg/room.psd,assets/bg/room_night.webp,wip,자체(AI생성-검수필)
```
```markdown
## asset-spec.md 필수 절
1. 기준 해상도·PPU / 2. 네이밍 규칙 / 3. 피벗 규약 / 4. 아틀라스 구성과 여백
5. 압축·포맷 정책(플랫폼별) / 6. 🔴 AI 생성물 표기 규약 / 7. 반려 사유 목록
```

## ✅ 품질 기준 (아트 리뷰 통과/반려)

```
통과
  [ ] 네이밍 규칙 100% 준수 (스크립트로 검사 — 예외 0)
  [ ] 피벗·기준선이 같은 카테고리 안에서 일치한다
  [ ] 아틀라스 여백(패딩) 확보 — 🔴 인접 스프라이트 픽셀이 새지 않는다(실기기 확인)
  [ ] 실제 게임 해상도에서 확인했다 (🔴 원본 100% 뷰어에서만 본 것은 검수가 아니다)
  [ ] 캐릭터 설정 일치 — babychat-tools/character-ssot 대조 통과
  [ ] AI 생성 에셋은 생성 표기 + 검수자 기록이 있다
  [ ] 프레임 예산 초과분에 사유가 적혀 있다
반려
  ❌ 임시 파일명(new_1.png, final_final.png)
  ❌ 🔴 게임 화면에서 확인하지 않은 납품
  ❌ 원본 파일 없이 png 만 납품 (수정 불가 = 부채)
  ❌ 텍스처 메모리 예산 초과 (→ game-client-architecture perf-budget)
```

## 🟧 심화 — 왜 아트가 성능 문제의 1순위 원인인가

```
인디 게임 프레임 저하 원인 빈도 (실무 통념):
  1  🔴 텍스처 과다·아틀라스 미구성 → 드로우콜 폭증
  2  투명(알파) 오버드로 — 큰 반투명 이펙트 여러 장 겹침
  3  해상도 과잉 — 화면에 32px 로 보이는 것을 512px 로 만들어 둠
공통점: 전부 아트 단계에서 만들어지고 개발 단계에서 발견된다.
🔴 그래서 아트 스펙에 「예산」이 들어가야 한다. 예쁨은 규격 안에서 겨룬다.
```
🔴 렌더·최적화 기법 자체는 기존 정본 `hq-domain-engineering/04-렌더파이프라인-셰이더-최적화.md`.

## 🟧 심화 — AI 생성 에셋을 쓸 때의 3규칙

```
1 정본은 SSOT 다        캐릭터 설정은 babychat-tools/character-ssot 가 정본이고,
                        생성물은 그 파생이다. 생성물이 설정을 바꾸지 않는다
2 🔴 일관성 검수 필수    comfyui-image-qa 로 대조. 눈으로 "비슷하다"는 근거가 아니다
3 표기와 권리            asset-list.csv 에 생성 여부·모델·검수자를 남긴다.
                        상업 배포 전 라이선스 조건을 재확인한다(→ open-source-license 정본)
```

## §8-C 파생본 3항목
```
① 부모 정본     (신규 저작) · 상위 참조: babychat-tools(SSOT·프롬프트 위생·이미지 QA) ·
                hq-design-reference(팔레트·아이콘) · combo-visual-art-v1 ·
                hq-domain-engineering/04(렌더 최적화) · 06(3D 에셋) · 07(애니메이션 리깅)
② 추가된 것     아트 규격 6항목 선확정 · 애니메이션 프레임 예산표와 공격 3구간 강제 ·
                게임필 5요소(히트스톱·흔들림 상한·사운드 1프레임 동기) ·
                asset-list.csv 서식 · 아트 리뷰 통과/반려 기준 · AI 생성 에셋 3규칙
🔴 ③ 수행 범위  이 스킬을 낀 에이전트는
                - 프로젝트 착수 시 아트 규격·네이밍·피벗 규약을 확정할 수 있다
                - 애니메이션 프레임 예산을 산정하고 초과분을 반려할 수 있다
                - 게임필 5요소로 타격감 결함을 진단하고 개선 지시를 낼 수 있다
                - 납품 에셋을 규격·일관성·예산 기준으로 검수하고 반려 사유를 낼 수 있다
                - 🔴 할 수 없는 것: 아트 스타일 최종 결정(아트 디렉터·사장) ·
                  실제 셰이더/렌더 구현(개발본부) · 캐릭터 설정 변경(SSOT 소유자)
```
