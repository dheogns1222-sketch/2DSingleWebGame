"""OpenAlex 검색/단건 조회 (표준 라이브러리만). 결과는 로컬 캐시에 저장."""
import argparse, hashlib, json, os, sys, urllib.parse, urllib.request

BASE = "https://api.openalex.org/works"
CACHE = os.environ.get("HQ_PAPER_CACHE") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".cache")
SORTS = {"relevance": "relevance_score:desc", "cites": "cited_by_count:desc", "date": "publication_date:desc"}


def fetch(url, offline):
    path = os.path.join(CACHE, hashlib.sha1(url.encode()).hexdigest() + ".json")
    if os.path.exists(path):
        return json.load(open(path, encoding="utf-8"))
    if offline:
        sys.exit("오프라인, 캐시 없음")
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "hq-paper-search"}), timeout=20) as r:
            data = json.load(r)
    except Exception as e:  # 네트워크 실패는 명시적으로 종료(결과를 지어내지 않는다)
        sys.exit(f"요청 실패: {e}")
    os.makedirs(CACHE, exist_ok=True)
    json.dump(data, open(path, "w", encoding="utf-8"), ensure_ascii=False)
    return data


def abstract(w, n=None):
    inv = w.get("abstract_inverted_index")
    if not inv:
        return "N/A"
    words = sorted((p, t) for t, ps in inv.items() for p in ps)
    text = " ".join(t for _, t in words)
    return text[:n] + "..." if n and len(text) > n else text


def cmd_search(a):
    q = urllib.parse.urlencode({"search": a.query, "per_page": a.limit, "page": a.page, "sort": SORTS[a.sort]})
    d = fetch(f"{BASE}?{q}", a.offline)
    print(f"전체 {d['meta']['count']}건, 페이지 {a.page}")
    for i, w in enumerate(d["results"], 1 + (a.page - 1) * a.limit):
        au = ", ".join(x["author"]["display_name"] for x in w["authorships"][:3])
        print(f"{i}. [{w['cited_by_count']}회] ({w['publication_year']}) {w['title']}\n   {au}\n   DOI {w.get('doi') or 'N/A'} | {w['id']}\n   초록: {abstract(w, 250)}\n")


def cmd_work(a):
    k = a.id.strip()
    if k.startswith("https://openalex.org/"):
        k = k.rsplit("/", 1)[1]
    elif k.startswith("https://doi.org/"):
        k = "doi:" + k
    elif not (k[:1] == "W" and k[1:].isdigit()):
        k = "doi:" + k
    w = fetch(f"{BASE}/{urllib.parse.quote(k, safe=':/')}", a.offline)
    src = (w.get("primary_location") or {}).get("source") or {}
    print(f"{w['title']}\n{w['publication_year']} | 인용 {w['cited_by_count']} | {src.get('display_name', 'N/A')}")
    print(f"DOI {w.get('doi') or 'N/A'} | OA {(w.get('open_access') or {}).get('oa_url') or '없음'}")
    print("저자:", ", ".join(x["author"]["display_name"] for x in w["authorships"][:10]))
    print("\n초록:", abstract(w), "\n\n관련:", *w.get("related_works", [])[:5])


p = argparse.ArgumentParser()
p.add_argument("--offline", action="store_true")
s = p.add_subparsers(dest="cmd", required=True)
a1 = s.add_parser("search"); a1.add_argument("query"); a1.add_argument("--limit", type=int, default=10)
a1.add_argument("--sort", choices=SORTS, default="relevance"); a1.add_argument("--page", type=int, default=1)
a2 = s.add_parser("work"); a2.add_argument("id")
for sp in (a1, a2):
    sp.add_argument("--offline", action="store_true")
args = p.parse_args()
(cmd_search if args.cmd == "search" else cmd_work)(args)
