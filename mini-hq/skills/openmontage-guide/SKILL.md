---
name: openmontage-guide
description: 영상 한 편을 기획부터 완성까지 에이전트가 수행하는 시스템 OpenMontage(AGPL-3.0)의 안내 전용 — 번들·링크 결합 금지, 사내 스킬로 재작성할 때도 코드 복사 금지. "영상 기획부터 맡기고 싶어", "레퍼런스 영상 분석 후 새 영상 제안" 요청에 참고. 제작 실행은 hyperframes로 충분. Use only as awareness; never bundle, never copy code.
---

# OpenMontage 안내 (우리 안내문 — 번들 금지, AGPL 경고)

- 원저작자: calesthio/OpenMontage(README는 OpenMontageInc/OpenMontage에도 있음, 복제 저장소 다수). 큐레이션·편집: 오대훈(racoonboy). 확인일 2026-12-08.
- **정본 저장소 확인 필요.** 복제본은 쓰지 않는다.

## 라이선스 경고
- **AGPL-3.0**: 네트워크로 제공하는 서비스에 섞으면 소스 공개 의무가 생기는 강한 카피레프트.
- 재배포 여부: **false**. 마스터북 zip·앱에 코드 포함 금지, 링크 결합 금지, 별도 설치 안내만.
- 사내 스킬로 다시 쓸 때도 코드를 복사하지 않는다(클린룸).

## 하는 일
YouTube·Shorts·Reel·TikTok·로컬 영상을 붙여 넣으면 대본·페이스·장면·키프레임·스타일을 분석해 개념 2~3안과 비용 견적을 낸 뒤 제작.

## 위험
- 설치가 크다(Python 3.10+, FFmpeg, Node 22+, `make setup`).
- 유료 API 선택(영상·음성·이미지 생성 서비스들, 기본 $10 상한). 결제 연결은 프로젝트 오너 승인.
- 참조 영상 다운로드 방식이 README에 없어 yt-dlp 사용 여부 **미확인**.
- 참조 영상과 같은 구성으로 만들면 **저작권·2차 저작물 위험**. 생성 산출물의 권리는 제공자별로 다르다.
- README가 pip·certifi 업그레이드를 요청한다(CA 인증서 사고 언급) → 그대로 따르기 전에 내용 확인.

## 설치
사용자가 저장소 안내를 직접 읽고 판단한다. AI가 대신 clone·설치·`make setup`을 실행하지 않는다.

## 우선순위 낮음
제작 실행은 이미 있는 `hyperframes`로 충분. 분석 아이디어만 참고하고 영상 안전 규칙(`hq-video-source-safety`)을 따른다.

## 사내 연결
`hyperframes` · `watch-video-guide` · `hq-audio-production` · `hq-video-source-safety` · `hq-oss-license`
