---
name: earshot-guide
description: 소리를 "귀로 확인"하는 CPU 전용 오디오 검수·합성 도구 earshot(Leonxlnx/earshot, 코드 MIT)의 설치·사용 안내 — 효과음 타이밍·화면 싱크·라우드니스 점검, 장면에 맞춘 효과음 합성. 코드는 이 폴더에 없다. "효과음 타이밍", "소리 싱크 확인", "귀로 확인", "효과음 합성", "earshot" 요청에 사용. Use to verify audio timing/loudness and synthesize SFX; offline mode recommended.
---

# earshot 안내 (우리 안내문 — 외부 코드 미포함)

- 원저작자: Leonxlnx(earshot). 코드 MIT, 모델 CLAP(Apache-2.0)·AST(BSD-3). 큐레이션·편집: 오대훈(racoonboy). 확인일 2026-12-08.
- 재배포: 코드는 가능하나 번들하지 않는다.

## 하는 일
라우드니스·타이밍·화면 싱크 점검, `sfx`로 특정 순간에 맞춘 효과음 합성, `kit`로 영상용 효과음 렌더. CLI + Python API + MCP(도구 20개).

## 라이선스·권리
- 렌더한 소리는 렌더한 사람 것(상업 이용·크레딧 불필요, 작성자 설명). 학습 소리 데이터는 퍼블릭 도메인·CC0.
- **본인 녹음으로 만든 fit은 그 녹음의 라이선스를 따른다.** 남의 소리를 넣어 학습·합성하지 않는다.

## 신뢰 범위
타이밍·라우드니스 판정은 신뢰, **장르·분위기 판정은 참고만**(블라인드 테스트 근거가 적다는 외부 평가).

## 설치 (사용자가 직접 실행 — AI 자동 실행 금지)
```
/plugin marketplace add Leonxlnx/earshot
/plugin install earshot@earshot
claude mcp add earshot --scope user -- earshot mcp
```
- PyPI 이름은 타 프로젝트 소유 → GitHub에서 설치. 기본 약 350MB, **첫 청취 호출 때 모델 약 1.1GB 다운로드**(디스크 2.2GB) → 프로젝트 오너 승인 후.
- 오프라인: `EARSHOT_OFFLINE=1`로 외부 다운로드 차단(모델을 미리 받아 둔 뒤).
- 선택 기능 `llm_critique`는 Gemini 키와 업로드 동의 플래그가 필요 → 쓰지 않는 것이 기본. MCP 등록은 설정 변경이므로 프로젝트 오너 승인.
- Codex 호환은 README에 없음(미확인).

## 사내 연결
`hq-audio-production`(라우드니스 정본) · `hq-game-audio-middleware` · `hq-audio-director-roles` · `hq-video-source-safety`
