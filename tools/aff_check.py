# 제휴 링크 실측 — 버튼의 href·rel·표시·고지 문구를 HTML 로 읽는다. 링크는 누르지 않는다.
#   python tools/aff_check.py                       # 로컬(http://127.0.0.1:8765)
#   python tools/aff_check.py https://<공개주소>/   # 라이브
# 결과를 out/aff_check.json 으로 남긴다.
import json
import pathlib
import sys
from urllib.parse import unquote

from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8765").rstrip("/")
LOCAL = BASE.startswith("http://127.0.0.1") or BASE.startswith("http://localhost")
OUT = pathlib.Path(__file__).resolve().parent.parent / "out"
OUT.mkdir(parents=True, exist_ok=True)

PAGES = [("home", "/index.html" if LOCAL else "/"), ("tokyo", "/tokyo-3n4d-budget/" + ("index.html" if LOCAL else ""))]

READ_JS = """() => {
  const a = [...document.querySelectorAll('#links a.btn')];
  return {
    count: a.length,
    disclosure: (document.querySelector('#links .disclosure')?.textContent || '').trim(),
    links: a.map(el => ({
      name: (el.firstChild?.textContent || el.textContent).trim(),  // 표시 태그(span) 앞의 사이트 이름
      label: el.textContent.trim(),
      href: el.getAttribute('href'),
      rel: el.getAttribute('rel'),
    })),
  };
}"""

report = {"base": BASE, "pages": {}}
fails = []
with sync_playwright() as p:
    # 이미 깔려 있는 크로미움을 가리킨다(새로 내려받지 않는다 — 설치는 승인 사항).
    shell = pathlib.Path(
        r"C:\Users\dscom\AppData\Local\ms-playwright\chromium_headless_shell-1248"
        r"\chrome-headless-shell-win64\chrome-headless-shell.exe"
    )
    br = p.chromium.launch(executable_path=str(shell)) if shell.exists() else p.chromium.launch()
    for name, path_ in PAGES:
        pg = br.new_page(viewport={"width": 1280, "height": 900})
        errs = []
        pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        pg.goto(BASE + path_, wait_until="networkidle")
        pg.wait_for_selector("#links a.btn", timeout=15000)
        d = pg.evaluate(READ_JS)
        d["console"] = errs
        by = {l["name"]: l for l in d["links"]}

        def want(site, merchant):
            l = by.get(site)
            if not l:
                return fails.append(f"{name}/{site}: 버튼 없음")
            if f"m={merchant}&a=A100711227" not in l["href"]:
                fails.append(f"{name}/{site}: href 에 m={merchant}&a=A100711227 없음 → {l['href'][:90]}")
            if "sponsored" not in (l["rel"] or ""):
                fails.append(f"{name}/{site}: rel 에 sponsored 없음 → {l['rel']}")
            if "제휴" not in l["label"]:
                fails.append(f"{name}/{site}: 「제휴」 표시 없음 → {l['label']}")

        want("아고다", "agoda")
        want("마이리얼트립", "myrealtrip")

        h = by.get("호텔스닷컴")
        if not h:
            fails.append(f"{name}/호텔스닷컴: 버튼 없음")
        else:
            if "linkprice" in h["href"]:
                fails.append(f"{name}/호텔스닷컴: 꺼야 하는데 제휴 링크가 붙었다 → {h['href'][:90]}")
            if "sponsored" in (h["rel"] or ""):
                fails.append(f"{name}/호텔스닷컴: rel 에 sponsored 가 붙었다")
            if "준비 중" not in h["label"]:
                fails.append(f"{name}/호텔스닷컴: 준비 중 문구 없음 → {h['label']}")

        if "수수료를 받을 수 있습니다" not in d["disclosure"]:
            fails.append(f"{name}: 정식 고지 문구가 아니다 → {d['disclosure'][:60]}")
        if "A100705491" in json.dumps(d, ensure_ascii=False):
            fails.append(f"{name}: 오라이몰 매체코드 A100705491 가 섞였다")
        if errs:
            fails.append(f"{name}: 콘솔 오류 {len(errs)}건")

        # 목적지(tu=)가 원래 예약 사이트로 가는지 — 디코딩만, 요청하지 않는다.
        for l in d["links"]:
            if "tu=" in (l["href"] or ""):
                l["target"] = unquote(l["href"].split("tu=", 1)[1])
        report["pages"][name] = d
        pg.close()
    br.close()

report["fails"] = fails
(OUT / "aff_check.json").write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf8")
for name, d in report["pages"].items():
    print(f"[{name}] 버튼 {d['count']}개 · 콘솔오류 {len(d['console'])}")
    for l in d["links"]:
        print("   " + l["label"].replace("\n", " ")[:28].ljust(30) + (l["href"] or "")[:96])
print(("\n실패 0 — 전부 통과" if not fails else "\n실패 %d건:\n  " % len(fails) + "\n  ".join(fails)))
sys.exit(1 if fails else 0)
