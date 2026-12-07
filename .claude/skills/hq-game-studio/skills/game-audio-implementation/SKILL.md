---
name: game-audio-implementation
description: 게임 안에서 사운드가 작동하게 만드는 규약 — 루프 포인트·적응형 BGM·믹스 버스·SFX 우선순위·미들웨어 판정과 오디오 QA.
domain: hq-game-studio
subdomain: audio
tags: [게임오디오, 적응형BGM, 루프, 믹스, SFX, Wwise, FMOD, 오디오QA]
version: '1.0'
author: ai-company-hq
license: internal
---

# Skill: 게임 오디오 구현 (Audio Implementation)

## 역할
사운드 **제작**이 아니라 **게임 내 작동**을 다룬다. 좋은 소리를 잘못 붙이면 나쁜 소리가 된다.
제작·믹싱·SFX 합성은 기존 정본이 있다 → `sonic-skills`, `make-sfx-core`,
`hq-pwa-audio-session`, `hq-audio-director-roles`, `combo-audio-production-v1`.

## 🔴 앱 어디서 하나
```
org.yaml         콘텐츠·아트본부 › 사운드팀 — sound-director(리드) · game-sound-designer
                 🔴 game-sound-designer 의 primary_role 이 「게임 BGM·효과음 설계」다 —
                    이 스킬의 1차 장착 대상
squads.yaml      taeyeop-library: game-sound-designer 50% (sound-director Ops 겸임 해소분)
pipelines.yaml   art 단계에서 제작 → dev 단계에서 구현·믹스 → qa 단계에서 오디오 QA
산출물 위치       03_PROJECTS\<프로젝트>\audio\ · docs\audio-spec.md · sound-list.csv
```

---

## 🟦 12B 판정형 — 미들웨어 판정 3문

```
Q1 적응형(상태에 따라 곡이 변형되는) 음악이 필요한가
Q2 동시 발음 200+ / 복잡한 공간 오디오가 필요한가
Q3 사운드 담당이 코드 없이 직접 튜닝해야 하나
   0~1개 예   → 🔴 엔진 내장 오디오로 충분. 미들웨어는 부채가 된다
   2~3개 예   → 미들웨어(FMOD/Wwise) 검토. 🔴 라이선스 조건·빌드 크기·플랫폼 지원 먼저 확인
```

## 🟦 12B 판정형 — 루프와 전환 (🔴 가장 흔한 결함)

```
[ ] BGM 루프 포인트가 샘플 단위로 맞는가 — 🔴 "거의 맞음"은 20분 들으면 반드시 들킨다
[ ] 인트로 + 루프 분리 구조인가 (반복 시 인트로를 다시 듣지 않게)
[ ] 씬 전환 시 페이드 규칙: out 300~600ms / in 200~400ms (값을 문서에 고정)
[ ] 🔴 같은 곡이 씬 전환에서 처음부터 다시 시작하지 않는가 (이어가기 정책 명시)
[ ] 일시정지 시 BGM 처리 정책 — 계속 / 볼륨 하강 / 정지 중 택1을 문서화
```

## 🟦 12B 판정형 — 믹스 버스와 우선순위

```
버스 구조 (최소)
  Master ─ Music        ─ 플레이어 설정 슬라이더 1:1 대응
         ─ SFX          ─ UI / Gameplay 서브버스 분리 권장
         ─ Voice        ─ 🔴 항상 최우선. 대사가 묻히면 게임이 망가진다
         ─ Ambience
🔴 덕킹: Voice 재생 중 Music -6dB 같은 규칙을 수치로 정하고 문서에 적는다
```
```
동시 발음 관리
  · 같은 SFX 다중 재생 제한(예: 동일 id 3개 초과 시 가장 오래된 것 정지)
  · 🔴 폴리포니 상한 초과 시 무엇을 버릴지 우선순위 표를 만든다
    Voice > 플레이어 행동 > 적 행동 > 환경 > UI
  · 프레임당 동시 발생 SFX 폭발(다중 타격·폭발) 시 「1프레임 1회」 병합 규칙
```

## 🟦 12B 판정형 — 접근성·플레이어 설정 (필수)

```
[ ] Master / Music / SFX / Voice 개별 볼륨 슬라이더 (0 포함)
[ ] 🔴 자막 옵션 — 대사 자막 + (가능하면) 중요 효과음 자막
[ ] 음소거 상태에서도 게임 진행에 필요한 정보가 시각으로 전달되나 (소리 단독 신호 금지)
[ ] 설정이 저장되고 재시작 후에도 유지되나
[ ] 시작 시 기본 볼륨이 과하지 않은가 (🔴 첫 실행 폭음은 환불 사유가 된다)
```

## 📄 산출물 템플릿 — sound-list.csv + audio-spec.md

```csv
id,type,용도,트리거,버스,우선순위,루프,파일,길이_s,상태
bgm_room_night,bgm,밤 방 배경,scene:room_night,Music,-,intro+loop,audio/bgm/room.ogg,92,done
sfx_hit_light,sfx,약공격 적중,event:hit.light,SFX/Gameplay,2,no,audio/sfx/hit_l.wav,0.4,wip
vo_nari_010,voice,ch01.010 대사,script:ch01.010,Voice,1,no,audio/vo/nari_010.wav,2.1,todo
```
```markdown
## audio-spec.md 필수 절
1. 버스 구조와 기본 레벨 / 2. 페이드·전환 규칙(ms) / 3. 폴리포니 상한과 우선순위표
4. 포맷·압축 정책(BGM=스트리밍 압축 / 짧은 SFX=비압축 메모리) / 5. 라우드니스 목표
6. 접근성 항목 / 7. 🔴 미들웨어 사용 여부와 사유
```

## ✅ 품질 기준 (오디오 QA 통과)

```
통과
  [ ] 루프 이음새 무결 — 각 BGM 을 3회 이상 루프시켜 확인한 기록
  [ ] 🔴 대사 명료도: Voice 재생 중 다른 소리에 묻히지 않는다(실기기 스피커로 확인)
  [ ] 라우드니스가 곡·씬 간에 튀지 않는다(측정값 표 첨부, 추정 금지)
  [ ] 볼륨 0 상태에서 게임 완주 가능
  [ ] sound-list.csv 의 모든 트리거가 실제로 발생하고, 고아 사운드 0
  [ ] 🔴 타격 SFX 와 애니메이션 프레임 동기(→ game-art-animation-pipeline 게임필 5)
반려
  ❌ 루프가 「거의 맞다」
  ❌ 볼륨 설정이 없거나 저장되지 않는다
  ❌ 측정 없이 "믹스 괜찮다"
  ❌ 🔴 첫 실행 기본 볼륨이 100%
```

## 🟧 심화 — 적응형 BGM 3형

```
① 레이어링(horizontal 아님, vertical)   같은 곡에 악기 레이어를 상태별로 얹고 뺀다
                                        🔴 가장 저렴하고 안전 — 인디 기본값
② 구간 전환(horizontal)                 마디 경계에서 다른 구간으로 점프. 마디 동기 필요
③ 스팅어                                 순간 이벤트에 짧은 프레이즈 삽입
구현 난이도: ① < ③ < ②. 🔴 ②는 마디·BPM 동기 로직이 필요해 미들웨어 없이는 비용이 급증한다.
```

## 🟧 심화 — 오디오는 마지막에 붙이면 안 되는 이유

```
· 타격감·조작감의 절반이 소리다 → 코어 루프 P1 판정에 임시 사운드라도 있어야 한다
· 🔴 대사 녹음/합성은 script lock 이후에만 가능 → 스크립트 지연이 그대로 오디오 지연이 된다
· 파일 크기가 빌드 용량의 큰 축 → 압축 정책이 늦으면 스토어 용량 제한에 걸린다
권장 순서: 임시(placeholder) 사운드로 먼저 붙여 체감을 검증하고, 최종본으로 교체한다.
```

## §8-C 파생본 3항목
```
① 부모 정본     (신규 저작) · 상위 참조: sonic-skills · make-sfx-core ·
                hq-pwa-audio-session · hq-audio-director-roles · combo-audio-production-v1
                (제작·믹싱·SFX 합성은 저 정본들이 담당 — 이 스킬은 게임 내 구현·QA)
                · 사내: org.yaml 사운드팀 game-sound-designer 실직무
② 추가된 것     미들웨어 판정 3문 · 루프/전환 체크 5항목 · 버스 구조와 덕킹·폴리포니 우선순위표 ·
                접근성 5항목 · sound-list.csv 서식 · 오디오 QA 통과 기준 ·
                적응형 BGM 3형 난이도 판정 · 「임시 사운드 먼저」 순서 규약
🔴 ③ 수행 범위  이 스킬을 낀 에이전트는
                - 미들웨어 도입 여부를 판정하고 사유를 문서화할 수 있다
                - 버스·덕킹·폴리포니 우선순위를 수치로 규정할 수 있다
                - 루프·전환·접근성 결함을 검수하고 반려할 수 있다
                - 사운드 목록과 트리거 매핑을 관리하고 고아 사운드를 찾아낼 수 있다
                - 🔴 할 수 없는 것: 실제 음원 제작·믹싱 판단(사운드팀 정본 스킬) ·
                  성우 계약·외부 발주(사장 결재) · 엔진 오디오 구현(개발본부)
```
