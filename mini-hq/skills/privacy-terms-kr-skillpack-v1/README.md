# 개인정보·약관 스킬팩 (privacy-terms-kr-skillpack-v1)

**목적**
requirements-review-skillpack-v1(요건 심의)이 "어떤 법이 적용되는지 포인터 수준"까지만
다루는 영역 중, 실무에서 반복적으로 걸리는 두 축 — ①개인정보 보호법(PIPA) 처리 체크리스트,
②이용약관·개인정보처리방침 초안 골격 — 을 채운다. 3차(자체 제작) 산출물이다.
(2026-08-03 법무공백 4단사다리 배치 — 1차 자산실 재확인·2차 온라인 서치에서 한국 PIPA/약관
특화 Claude 스킬을 찾지 못해 제작. `hq-oss-license`과 마찬가지로 requirements-
review-skillpack-v1의 형제 팩이다.)

## 중요한 한계 (반드시 읽기 — requirements-review-skillpack-v1과 동일 원칙)

1. **법령 조문 전문을 담지 않는다.** 개인정보 보호법·시행령은 개정이 잦다. 이 팩은
   "무엇을 확인해야 하는지(체크리스트)"만 제공한다.
2. **실시간 조문 검증은 온라인이 필요하다** — 법제처 국가법령정보센터(law.go.kr) 또는
   Open API 원문 대조. 오프라인에서는 이 팩의 지식만으로 **일반적인 체크리스트 점검·문서
   골격 작성**까지는 완결되지만, **개정 여부·최신 시행일자 확인**은 온라인이 있어야 한다.
3. 여기 담긴 약관·처리방침 템플릿은 **골격(뼈대)** 이다. 실제 발행 전 공정거래위원회
   표준약관·최신 개인정보보호위원회 고시와 대조해 채워야 한다. **법률 자문이 아니다.**

## 디렉터리 구조

```
privacy-terms-kr-skillpack-v1/
├── README.md
├── skills/
│   ├── pipa-privacy-review/SKILL.md      ← 개인정보 처리 체크리스트 심사
│   └── terms-drafting/SKILL.md           ← 이용약관·처리방침 초안 작성
└── knowledge/
    ├── 01-pipa-checklist.md
    ├── 02-terms-and-privacy-policy-templates.md
    └── 03-copyright-ai-content-kr.md
```

## 우리 프로젝트 적용 지점

- **Taste Journey(커플 맛집 PWA)** — 위치정보·계정정보 수집 → PIPA 수집·이용 동의, 처리방침
  법정 기재사항 대상.
- **게임 프로젝트** — 회원가입·인앱결제 도입 시 이용약관, 미성년자 이용 시 법정대리인 동의.
- **AI Company HQ 대시보드** — 현재 개인 전용(외부 이용자 없음) → 이 팩 적용 대상 아님.
  공개 배포로 전환되는 시점에 재검토.
  거래법 등은 requirements-review-skillpack-v1 knowledge/02(§5)가 이미 포인터로 커버.
