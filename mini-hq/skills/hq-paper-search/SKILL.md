---
name: hq-paper-search
description: 학술 논문을 OpenAlex(무료·키 불필요)로 검색하고 DOI/ID로 단건 조회하는 사내 도구 — 파이썬 표준 라이브러리 스크립트, 결과 로컬 캐시로 오프라인 재열람, 두뇌 위키 저장 연결. "논문 찾아줘", "근거 논문", "인용 많은 논문", "DOI로 조회" 요청에 사용. Use when a claim needs scholarly backing or the boss asks for papers; needs network for fresh queries, cache for offline.
license: CC-BY-NC-4.0
metadata:
  author: 오대훈(racoonboy)
  credit: "제작·저작권: 오대훈(racoonboy) — 로컬 LLM 개발 및 RAW 시스템 체계 설립자"
  version: "1.5.0"
  origin: "②"
  inspiredBy: "방법 참고: https://github.com/ykdojo/paper-search (MIT)"
---

# HQ 논문 검색 (Paper Search)

OpenAlex 공개 API로 논문을 찾는다. 이 PC에 jq가 있다고 가정하지 않으므로 `scripts/openalex.py`(파이썬 표준 라이브러리만)를 쓴다.
네트워크가 있어야 새 검색이 되고, 한 번 받은 결과는 캐시에 남아 오프라인에서도 다시 볼 수 있다.

## 사용
```
python <스킬 설치 폴더>/hq-paper-search/scripts/openalex.py search "질의" [--limit 10] [--sort relevance|cites|date] [--page 1]
python <스킬 설치 폴더>/hq-paper-search/scripts/openalex.py work  <DOI 또는 https://doi.org/... 또는 W숫자 ID>
python <스킬 설치 폴더>/hq-paper-search/scripts/openalex.py search "질의" --offline   # 캐시만 읽음
```
- 셸은 Bash 도구로만 쓴다. 창을 띄우지 않는다.
- 캐시 위치: 기본 스킬 폴더의 `.cache/`(검증·배포 시 제외)(환경변수 `HQ_PAPER_CACHE`로 변경). 질의 문자열 해시 단위 JSON.
- `work` 결과의 관련 논문 ID를 다시 `work`에 넣으면 인용 그래프를 따라갈 수 있다.

## 검색 요령
- **구체적으로**: "이중언어 집행기능 효과"처럼 개념 2~3개가 좋고 "이중언어 뇌" 같은 넓은 말은 잡음이 많다. 영어 질의가 결과가 훨씬 많다.
- 주제 탐색은 `relevance`, 이정표가 될 고전 논문은 `cites`, 최신 동향은 `date`.
- 목록의 초록이 N/A이면 `work`로 단건 조회한다.
- 근거가 필요할 땐 순서: 넓게 검색 → 인용·연도 보고 후보 3~5개 → `work`로 초록 확인 → (저자, 연도, 저널) 형식으로 인용.

## 한계 정직하게 적기
- 인용수는 OpenAlex 기준이며 분야별 편차가 크다. 인용 많음 = 옳음이 아니다.
- 초록이 없거나 잘리면 "초록 확인 못 함"이라 쓰고 결론을 내리지 않는다.
- 논문 한 편으로 사실을 단정하지 않는다. 사실 판정은 `hq-fact-check`로 이어서 한다.
- 네트워크가 막히면 스크립트가 "오프라인, 캐시 없음"으로 끝난다. 이때 기억에서 논문을 지어내지 않는다.

## 저장
쓸 만한 결과는 두뇌 위키(`01_BRAIN\Cloade 수뇌부\wiki`)에 질의·날짜·후보 표로 남겨 같은 검색을 되풀이하지 않는다. 원문 PDF는 `raw-sources`에 두고 수정하지 않는다.

---
제작·저작권: 오대훈(racoonboy) — 로컬 LLM 개발 및 RAW 시스템 체계 설립자
