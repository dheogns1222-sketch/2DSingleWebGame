// 타자기 효과용 순수 함수: 경과 시간(초)과 초당 글자 수로 보여줄 글자 수를 계산
export function typedCount(total, elapsed, cps = 30) {
  return Math.max(0, Math.min(total, Math.floor(elapsed * cps)));
}
// 대사 원소(문자열 | 객체)를 { who?, text, face?, choices? } 형태로 통일
export function normLine(l) {
  return typeof l === 'string' ? { text: l } : { ...l, text: String(l.text ?? '') };
}
