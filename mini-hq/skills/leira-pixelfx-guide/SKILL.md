---
name: leira-pixelfx-guide
description: 도트 이펙트 제작·편집 프로그램 Leira PixelFX(무료 베타, Electron 앱)의 사용 안내 — 이펙트 분류 지도, 내보내기→엔진 임포트 점검, 출처 라벨(Leira/MIT/CC0) 기록, 상업 이용 전 체크리스트. 프로그램·이펙트 파일은 이 폴더에 없다. "픽셀 이펙트", "도트 이펙트", "스킬 이펙트 시트", "타격·마법 이펙트", "PixelFX" 요청에 사용. Use when sourcing or exporting pixel-art effect sheets for a game; never bundles Leira files.
---

# Leira PixelFX 사용 안내 (우리 안내문 — 프로그램·이펙트 미포함)

- 원저작자: Leira Studio(프로그램·원본 이펙트), pixelfx.io(MIT), OpenGameArt 제작자들(CC0). 큐레이션·편집: 오대훈(racoonboy)
- 출처 갈래: ③ 외부 안내형. 확인일 2026-12-08(소개 페이지 기준, 숫자는 바뀔 수 있음).

## 하는 일
이펙트를 둘러보고 편집해 투명 배경으로 내보내는 데스크톱 프로그램(Windows·macOS·Linux). 라이브러리 552개 = Leira 오리지널 218 + pixelfx.io 244(MIT) + OpenGameArt 90(CC0). 장면 편집기 있음.
Leira 218개 분류: 근접·주문·원거리·UI·환경·합성·버프·함정·방어·이동·획득 아이템·상태·폭발·날씨·등장/죽음·순간이동.

## 라이선스 (먼저 읽는다)
| 구성 | 상태 | 조건 |
|---|---|---|
| 프로그램 | Leira Studio 저작권 | 재배포 조건 없음 → **재배포 불가로 간주** |
| Leira 원본 218개 | **미확인** | 약관상 별도 라이선스가 없으면 개인·비상업만. 복제·배포·상업 이용 금지 |
| pixelfx.io 244개 | MIT | **저작권 표기 유지 필수** |
| OpenGameArt 90개 | CC0 | 제작자 표기 권장 |
- 재배포 여부: **false**. 마스터북 zip·앱·저장소에 프로그램이나 이펙트 파일을 넣지 않는다.
- **상업 출시 게임에는 MIT·CC0로 표시된 이펙트만** 쓴다. Leira 원본은 Leira에 서면 확인을 받은 뒤에만, 그 전에는 비상업·시안용.
- 문의처는 사이트 약관 페이지에 있다. 문의 메일 발송은 프로젝트 오너 승인 사항.

## 출처 라벨 기록 규칙
이펙트를 하나 쓸 때마다 `credits.yaml` 계열에 한 줄 남긴다: 이름 · 출처(Leira / pixelfx.io-MIT / OGA-CC0) · 라이선스 · 표기 문구 · 사용 위치 · 상업 가능 여부. 라벨이 없는 이펙트는 상업 빌드에 넣지 않는다.

## 쓰는 순서
1. 이펙트를 명세 한 줄(프레임 수·크기·지속·동시 상한)로 먼저 적는다 → `hq-game-design-kit`의 이펙트 예산.
2. 프로그램에서 고른 뒤 출처 라벨을 확인하고 투명 PNG 시트로 내보낸다. 내보내기 형식과 엔진 연동은 소개 페이지에 명시가 없으니 직접 메뉴로 확인한다.
3. 임포트는 `hq-pixel-pipeline` 규칙(필터 없음·정수 배율·16 단위). 웹 게임은 `hq-web-game-kit`, Godot 자동화는 `cli-anything-godot`.
4. 시트 크기·프레임 수를 data 표에 기록하고 예산 안인지 점검.

## 쓰지 말 때
- 코드로 도트를 직접 렌더 → `pixelcore-guide`. 3D 이펙트 → 해당 없음.
- 출처 불명 이펙트를 상업 빌드에 넣는 경우.

## 설치·보안
- 설치는 사용자가 공식 사이트에서 직접 받는다. AI가 내려받거나 실행하지 않는다. 설치 전 프로젝트 오너 승인.
- 이 PC의 설치 폴더에는 Leira 자체 LICENSE가 없다(Electron·Chromium 문서뿐). 이펙트 파일이 폴더에 노출돼 있지 않으니 폴더를 복사해 배포하는 일 자체가 성립하지 않는다. 바이너리는 열지 않는다.

## 사내 연결
게임 아틀라스 이펙트 카드(불·먼지·레벨업·가드 등: 카드 하단에 분류명만 참고로) · `hq-game-design-kit` · `hq-pixel-pipeline` · `hq-web-game-kit` · `cli-anything-godot` · `hq-oss-license`
