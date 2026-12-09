---
name: hq-video-source-safety
description: 영상을 내려받거나 분석하는 도구(yt-dlp·watch·OpenMontage 등)를 쓸 때 공통으로 지키는 안전 규칙 — 약관, 저작권, 외부 업로드, 본인 권리 자료만. "영상 다운로드", "유튜브 영상 분석", "레퍼런스 영상 따와", "yt-dlp" 요청에 사용. Use before any video download/analysis tool run.
license: CC-BY-NC-4.0
metadata:
  author: 오대훈(racoonboy)
  credit: "제작·저작권: 오대훈(racoonboy) — 로컬 LLM 개발 및 RAW 시스템 체계 설립자"
  version: "1.5.0"
  origin: "②"
---

# 영상 소스 안전 규칙 (사내 ② 클린룸)

제작·저작권: 오대훈(racoonboy) — 로컬 LLM 개발 및 RAW 시스템 체계 설립자

1. **권리**: 본인 소유·사용 허가를 받은·라이선스가 허용하는 영상만 다룬다. 분석 목적이면 분석 전용 임시 보관 후 삭제.
2. **약관**: 사이트 이용약관(특히 YouTube)이 다운로드를 막을 수 있다. 다운로드한 영상의 저작권은 약관과 별개로 남는다. 약관 허용 여부가 불분명하면 멈추고 사용자에게 묻는다.
3. **금지**: 재업로드·재배포, 쿠키·로그인 계정을 쓴 다운로드(계정 위험), 참조 영상과 같은 구성으로 복제 제작.
4. **외부 업로드**: 클라우드 인식 엔진(Gemini·Groq·OpenAI 등)은 영상·오디오를 외부로 보낸다. 기본은 로컬 엔진, 클라우드는 사용자 확인 후.
5. **도구 실행**: yt-dlp 자동 업데이트(`-U`)로 바이너리가 바뀔 수 있다. 설치·실행은 사용자가 직접, 창 없이.
6. 결과물에는 원본 출처와 확인한 권리 근거를 한 줄 남긴다.

적용 대상: `watch-video-guide` · `openmontage-guide` · yt-dlp를 호출하는 모든 흐름.

---
제작·저작권: 오대훈(racoonboy) — 로컬 LLM 개발 및 RAW 시스템 체계 설립자
