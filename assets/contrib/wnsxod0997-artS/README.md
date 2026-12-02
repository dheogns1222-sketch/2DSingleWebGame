# wnsxod0997-artS 작업 공간 (격리)

다른 사람 작업과 겹치지 않도록 내 에셋은 이 폴더 안에서만 만든다.

| 폴더 | 용도 |
|---|---|
| `varco_raw/` | VARCO에서 받은 원본 (4×4 시트, 마젠타 배경) |
| `sprites/` | 분할·후처리 끝난 결과물 (게임 반영 후보) |
| `wip/` | 실험·임시 파일 |

## 격리 규칙
1. `assets/sprites/`, `assets/varco_raw/`, `src/`, `tools/` 등 공용 파일은 직접 고치지 않는다. 필요하면 원작자와 먼저 합의한다.
2. 빌드(`tools/build.mjs`)는 `assets/sprites/*.png`만 넣으므로, 이 폴더는 게임에 영향을 주지 않는다.
3. 게임에 반영하려면 원작자 승인 후 `sprites/`의 파일을 같은 키 이름으로 `assets/sprites/`에 옮긴다.
4. 작업 브랜치: `feature/wnsxod0997-artS-assets`. 커밋·푸시·PR은 원작자 승인 뒤에만 한다.
5. 이 폴더는 로컬 `.git/info/exclude`로 추적에서 빠져 있어 실수로 스테이징되지 않는다. 올릴 때 그 줄을 지운다.
