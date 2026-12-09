# 측정 스니펫 (Python Playwright, 숨김 헤드리스)

실행은 `03_PROJECTS\ai-company-hq\venv\Scripts\python.exe -I 스크립트.py <URL>` — 터미널 창 없이 Bash 도구로만. 브라우저 창은 `headless=True`라 뜨지 않는다.

```python
import sys, json
from playwright.sync_api import sync_playwright

URL = sys.argv[1]
JS = """() => {
  const pick = (el) => { const c = getComputedStyle(el); return {
    font: c.fontFamily, size: c.fontSize, line: c.lineHeight, weight: c.fontWeight,
    track: c.letterSpacing, color: c.color, bg: c.backgroundColor,
    radius: c.borderTopLeftRadius, shadow: c.boxShadow, border: c.borderTopWidth + ' ' + c.borderTopColor }; };
  const take = (sel) => [...document.querySelectorAll(sel)].slice(0, 3).map(pick);
  return { h1: take('h1'), h2: take('h2'), body: take('p'), button: take('button, a[class*=btn]'),
           card: take('[class*=card]'), root: getComputedStyle(document.documentElement).backgroundColor };
}"""
with sync_playwright() as p:
    try: b = p.chromium.launch(headless=True)
    except Exception: b = p.chromium.launch(channel="chrome", headless=True)
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.goto(URL, wait_until="load", timeout=30000)
    print(json.dumps(pg.evaluate(JS), ensure_ascii=False, indent=1))
    b.close()
```

- 출력은 JSON 값이다. 이를 `--taste-*` 변수와 규칙 줄로 옮긴다(소스 이름 대신 역할 이름).
- 호버 상태가 필요하면 요소에 `pg.hover()` 후 같은 함수를 다시 읽는다.
- 페이지 텍스트(카피)는 읽어도 결과에 옮기지 않는다.
- 브라우저가 둘 다 없으면 설치하지 말고(다운로드는 사용자 확인 필요) 스크린샷 수동 절차로 넘어간다.
