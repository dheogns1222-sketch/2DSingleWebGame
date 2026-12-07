"""UI 슬롭 후보 스캐너 — 읽기 전용. 사용: python scan.py <폴더> [--json]"""
import json, os, re, sys

SKIP_DIRS = {"node_modules", "dist", "build", ".git", "venv", "__pycache__", "fonts"}
EXT = (".css", ".js", ".html", ".jsx", ".tsx", ".vue", ".svelte", ".md")
# (id, 이름, 정규식)
RULES = [
    ("S01", "남보라 그라데이션", r"(#6366f1|#8b5cf6|#a855f7|indigo-\d+|violet-\d+|purple-\d+).{0,80}(#a855f7|#8b5cf6|#ec4899|purple-\d+|pink-\d+)|linear-gradient\([^)]*#(6366f1|a855f7)"),
    ("S02", "글자 그라데이션", r"background-clip\s*:\s*text|-webkit-background-clip\s*:\s*text|bg-clip-text"),
    ("S03", "빛나는 점(글로우 shadow)", r"box-shadow\s*:[^;]*0\s+0\s+\d+px[^;]*(rgba|#)"),
    ("S04", "색 띠 왼쪽 테두리 콜아웃", r"border-left\s*:\s*[3-6]px\s+solid|border-l-4"),
    ("S05", "큰 번지는 그림자", r"box-shadow\s*:[^;]*\d{2,}px\s+\d{2,}px\s+\d{2,}px"),
    ("S06", "최대 둥글기", r"border-radius\s*:\s*(9{3,}|\d{4,})px|rounded-full"),
    ("S07", "유리 효과", r"backdrop-filter\s*:\s*blur|backdrop-blur"),
    ("S08", "튀는 호버", r"hover[^{]*\{[^}]*transform\s*:[^;]*(scale\(1\.[1-9]|translateY\(-[4-9]px)"),
    ("S09", "이모지 장식(제목/버튼)", r"<(h[1-6]|button)[^>]*>\s*[\U0001F300-\U0001FAFF\u2728\u26A1\u2B50]"),
    ("S10", "AI 카피 말투", r"not just [^.]{3,40}[—-]+\s*it'?s|단순한[^.]{1,20}(이?가 아니라|이 아닌)|한 단계 더|게임 체인저|혁신적인|원활한|seamless"),
    ("S11", "지어낸 통계 후보", r"\b\d{1,3}(,\d{3})*\+\s*(users|developers|customers|사용자|개발자|고객)|99\.9\s*%\s*(uptime|가동)|24/7"),
    ("S12", "장식 배지", r"(✨|🔥|🚀)\s*(New|NEW|Beta|BETA|Popular|인기)|>\s*(NEW|BETA)\s*<"),
    ("S13", "기본 폰트 일색", r"font-family\s*:\s*['\"]?(Inter|Space Grotesk)"),
]
COMPILED = [(i, n, re.compile(p, re.I)) for i, n, p in RULES]


def scan(root):
    hits = []
    for r, ds, fs in os.walk(root):
        ds[:] = [d for d in ds if d not in SKIP_DIRS]
        for f in fs:
            if not f.endswith(EXT) or f.endswith((".min.js", ".min.css")):
                continue
            p = os.path.join(r, f)
            try:
                lines = open(p, encoding="utf-8", errors="ignore").read().splitlines()
            except OSError:
                continue
            for n, line in enumerate(lines, 1):
                if "slop-ignore" in line:  # 의도로 확정한 줄은 이 주석으로 표시
                    continue
                for i, name, rx in COMPILED:
                    if rx.search(line):
                        hits.append({"id": i, "tell": name, "file": os.path.relpath(p, root), "line": n, "text": line.strip()[:110]})
    return hits


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not args:
        sys.exit("사용: python scan.py <폴더> [--json]")
    res = scan(args[0])
    if "--json" in sys.argv:
        print(json.dumps(res, ensure_ascii=False, indent=1))
    else:
        by = {}
        for h in res:
            by.setdefault((h["id"], h["tell"]), []).append(h)
        for (i, name), hs in sorted(by.items()):
            print(f"\n[{i}] {name} — {len(hs)}건")
            for h in hs[:15]:
                print(f"  {h['file']}:{h['line']}  {h['text']}")
            if len(hs) > 15:
                print(f"  ... 외 {len(hs) - 15}건")
        print(f"\n→ {len(by)}개 증상군, 총 {len(res)}건 (후보일 뿐: 의도 여부는 사람이 판정)")
