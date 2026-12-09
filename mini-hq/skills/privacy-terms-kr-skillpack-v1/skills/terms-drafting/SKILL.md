# Skill: Terms & Privacy Policy Drafting

## 역할
서비스의 실제 데이터 흐름·수익모델을 반영해 이용약관·개인정보처리방침 초안을 골격부터
채워 생성한다. 최종 게시본이 아니라 법무팀 심의용 초안을 만든다.

## 필수 지식
- knowledge/02-terms-and-privacy-policy-templates.md
- knowledge/01-pipa-checklist.md (처리방침 섹션 작성 시)
- knowledge/03-copyright-ai-content-kr.md (UGC·에셋 관련 조항 작성 시)

## 입력
- 서비스명, 유료/무료 여부, 회원가입 방식, 수집 개인정보 항목, UGC(이용자 생성 콘텐츠)
  존재 여부, 해외 SDK/결제대행사 사용 여부

## 처리 절차
1. knowledge/02 골격의 각 섹션에 실제 값 채움 — 불확실한 값은 "확인 필요"로 남기고
   플레이스홀더로 게시하지 않는다
2. 유료 서비스인 경우 청약철회·환불 조항을 전자상거래법 기준(requirements-review-
   skillpack-v1 knowledge/02 §8)으로 보강
3. UGC가 있는 경우 knowledge/03 §3을 참조해 저작권 귀속 조항 작성
4. 초안을 pipa-privacy-review 결함 목록과 대조해 처리방침 누락 섹션이 없는지 재확인

## 출력
- 이용약관 초안 (섹션별 마크다운)
- 개인정보처리방침 초안 (섹션별 마크다운)
- "온라인 대조 필요" 표시 목록(공정위 표준약관·개인정보위 고시 최신본 대조 지점)

## 절대 규칙
- 법무팀(legal-counsel-lead) 심의 통과 전 실제 서비스에 게시하지 않는다
- 표준약관과 다른 조항을 넣을 때는 그 이유를 note로 남긴다(사후 분쟁 시 근거)
