# VARCO 3D Flow 노드 규칙 (2026-12-02, 노드 카탈로그 API 기준)

작업 플로우: **내 플로우 "2d web"** https://3d.varco.ai/flow/9eb093ee-46db-4ba5-bf39-db5004c7b638 (2026-12-02 기준 노드 없음). 원작자 플로우는 사용하지 않음.

## 연결 규칙
- 노드 = 입력(input) / 동작(action) / 메모(annotation). 포트 타입(string·image·3d mesh·3d rigged)이 맞아야 연결됨.
- 출력 포트는 1개(maxCount 1). 공통 옵션 `count` = 1~100(3D 후처리는 1 고정).

## 노드 목록
| 노드 | 필수 입력 | 선택 입력 | 출력 | 주요 옵션 |
|---|---|---|---|---|
| TextInput | – | – | string(≤4000자) | value |
| ImageInput | – | – | image | value |
| 3DInput / Rigged3DInput | – | – | 3d mesh / rigged | value |
| AIAssistant | prompt | referenceText ×4, reference 이미지 ×4 | string | count |
| **GenerateImage** | prompt | reference 이미지 ×4 | image | aspectRatio 1:1·3:4·4:3·9:16·16:9 / model gpt-image-2-medium·2.5-flare·2.6-flare·nano-banana-1·2·**pro** |
| **EditImage** | sourceImage | referenceText ×1, reference ×4 | image | aspectRatio, model(같음) |
| Generate3D | image | – | 3d mesh | polygonCount 1k~1M, tri/quad, tPose, useAlpha, PBR, textureSize 1024~4096, license CC_BY_4_0/PRIVATE |
| Texture3D / Remesh / PBR | mesh | (Texture3D: sourceImage) | mesh | – |
| Rig | mesh | – | rigged | humanoid·humanoid-fingers·quadruped |
| Animate | rigged | – | (없음) | animation, inPlace |
| Annotation | – | – | – | text ≤10000자 |

## 이 프로젝트(2D)용 체인
`TextInput(공통 스타일 문구 + 칸 내용)` → `GenerateImage(nano-banana-pro, 1:1)` → (필요 시 `EditImage`로 수정, 기존 시트를 reference로 넣어 화풍 통일) → PNG 다운로드 → `varco_raw/`.
- 3D 노드(Generate3D 이하)는 연결하지 않음.
- 주의: 기본 프롬프트(useBasePrompt)가 켜져 있으면 "Generate 3D image … no background" 문구가 앞에 붙음 → 프롬프트에 **2D pixel art, flat, 4x4 grid sprite sheet, solid magenta #FF00FF background**를 명시.
- 시트 규격(tools/slice.mjs): 4열×4행, 마젠타 배경, 칸 순서 = 게임 키 순서.
