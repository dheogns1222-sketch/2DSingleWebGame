# 검사기 골격 (바닐라 JS, 의존성 0)

```js
const ALLOWED = {
  text:    ['md'],
  card:    ['head', 'body', 'tone', 'src'],
  table:   ['cols', 'rows', 'src'],
  chart:   ['kind', 'unit', 'series', 'src'],
  steps:   ['items'],
  compare: ['left', 'right'],
};
const LIMIT = { blocks: 8, rows: 20, pts: 24, items: 10, chars: 200 };
const TONES = ['info', 'ok', 'warn', 'stop'];

const clip = (s) => String(s ?? '').slice(0, LIMIT.chars);       // 글자만 — 렌더는 textContent로
function asText(b) {                                              // 조각 → 글 폴백
  return { t: 'text', md: clip(JSON.stringify(b).replace(/[{}"\[\]]/g, ' ')) };
}

export function parseAnswer(raw) {
  let doc;
  try { doc = JSON.parse(raw); } catch { return { blocks: [{ t: 'text', md: String(raw) }], fallback: 'parse' }; }
  if (!doc || doc.v !== 1 || !Array.isArray(doc.blocks))
    return { blocks: [{ t: 'text', md: String(raw) }], fallback: 'schema' };
  let degraded = 0;
  const blocks = doc.blocks.slice(0, LIMIT.blocks).map((b) => {
    if (!b || !ALLOWED[b.t]) { degraded++; return asText(b); }
    const clean = { t: b.t };
    for (const k of ALLOWED[b.t]) if (k in b) clean[k] = b[k];    // 목록 밖 속성은 버린다
    if (clean.tone && !TONES.includes(clean.tone)) clean.tone = 'info';
    if (b.t === 'table' && !(Array.isArray(clean.cols) && Array.isArray(clean.rows))) { degraded++; return asText(b); }
    if (clean.rows) clean.rows = clean.rows.slice(0, LIMIT.rows);
    return clean;
  });
  return { blocks, fallback: degraded ? 'partial' : null, degraded };
}
// 렌더러 규칙: 모든 문자열은 textContent / createTextNode 로만 넣는다. innerHTML 금지.
```

시험 5개(최소): 정상 / 파싱 실패 → 글 / 모르는 `t` → 그 조각만 글 / 상한 초과 잘림 / `<img onerror=…>` 같은 문자열이 **글자 그대로** 나오는지.
