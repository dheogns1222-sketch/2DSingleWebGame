# zkfks4545 작업 격리 폴더

다른 협업자 작업과 겹치지 않게 분리한 개인 작업·백업 공간.

## 작업 방식 (2026-12-02 확정)
- **VARCO 플로우: 내 플로우 "2d web"** https://3d.varco.ai/flow/9eb093ee-46db-4ba5-bf39-db5004c7b638
  - 앞으로 필요한 에셋은 여기에 노드를 만들어 추출한다.
  - 원작자 플로우(200ae46b-…)에는 접근하지 않는다.
- 이 경로(`C:\Users\mbc\Documents\ncai kimjunseok\webgame\2DSingleWebGame`)는 **백업 용도**. 여기서는 커밋·푸시하지 않는다.
- 확정된 에셋·기획만 나중에 **GitHub Desktop**으로 최종 업로드(원작자 승인 후, PR).

## 폴더
| 경로 | 내용 |
|---|---|
| `varco_raw/` | VARCO에서 받은 원본 시트(4열×4행, 마젠타 배경 #FF00FF) |
| `sprites/` | 분할·후처리한 개별 PNG (게임 키 이름, 영어 소문자) |
| `prompts/` | VARCO 프롬프트 기록 (공통 스타일 문구 + 칸별 내용) |
| `notes/` | 기획·작업 메모, 적용 요청 목록 |

## 격리 규칙
1. 이 폴더 밖 파일(`assets/sprites/`, `assets/varco_raw/`, `src/`, `tools/`, `index.html`, `package.json`)은 수정하지 않는다.
2. `npm run build`는 `assets/sprites/*.png`만 읽으므로 이 폴더는 게임 빌드에 들어가지 않는다.
3. `npm run assets`(slice.mjs)는 `assets/sprites/`를 덮어쓰므로 실행하지 않는다.
4. 게임 반영이 필요하면 `notes/`에 "키 이름 · 크기 · 교체 대상"을 적어 PR 본문으로 원작자에게 요청.
