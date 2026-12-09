---
name: watch-video-guide
description: 영상 링크·파일을 장면 프레임+타임스탬프 자막으로 바꿔 분석하는 플러그인 watch(bradautomates/claude-video, MIT)의 설치·사용 안내와 영상 안전 규칙. 코드는 이 폴더에 없다. "영상 봐줘", "영상 분석", "유튜브 요약", "장면 캡처", "자막 추출", "watch" 요청에 사용. Use to analyze a video you have rights to; local engine first, cloud only after owner approval.
---

# watch 안내 (우리 안내문 — 외부 코드 미포함)

- 원저작자: bradautomates(claude-video, 스킬명 watch). MIT. 큐레이션·편집: 오대훈(racoonboy). 확인일 2026-12-08.
- 저장소 확인: 비슷한 이름의 저장소가 여럿이다. 설치 전 사용자가 본 화면과 **저장소 주소를 대조**한다.
- 재배포: 가능(MIT)하나 번들하지 않는다.

## 하는 일
URL 또는 로컬 영상을 장면 인식 프레임+타임스탬프 자막으로 변환. 자막 우선, 없으면 Whisper 계열(WhisperX 로컬 / Groq / OpenAI / Gemini).

## 영상 안전 규칙 (필수 — `hq-video-source-safety` 참조)
- 본인 소유·사용 허가를 받은 영상, 또는 분석 전용 임시 보관만. 재업로드·재배포 금지.
- 사이트 약관(특히 YouTube) 위반 소지가 있다. 내부에서 yt-dlp·ffmpeg를 호출한다.
- 쿠키·로그인 다운로드 금지.

## 보안 주의
- **로컬 엔진이 기본.** Gemini 선택 시 영상·오디오가 Google에 업로드, Groq·OpenAI 선택 시 오디오 전송 → 클라우드는 사용자 확인 후에만. API 키는 사용자가 직접 설정하고 AI에게 보여주지 않는다.
- WhisperX 로컬: 디스크 약 3GB·RAM 8GB 이상. 작성자가 검증한 플랫폼은 Apple Silicon뿐 → 이 Windows PC는 **미검증**.
- yt-dlp 자동 업데이트(`-U`)로 바이너리가 바뀔 수 있다. Python 3.10+.

## 설치 (사용자가 직접 실행 — AI 자동 실행 금지)
```
/plugin marketplace add bradautomates/claude-video
/plugin install watch@claude-video
```
Claude Code 플러그인이다(Chat·Cowork 불가). 창 없이 실행, 프로젝트 오너 승인 후 설치.

## 쓰지 말 때
저작권 있는 영상의 재배포·재업로드, 쿠키 로그인 다운로드.

## 사내 연결
`hq-video-source-safety` · `hyperframes` · `openmontage-guide` · `earshot-guide`
