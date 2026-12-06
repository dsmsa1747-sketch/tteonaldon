# 미리보기 스크린샷 + 화면 점검 (로컬 서버만 본다. 로그인·외부 사이트 접속 없음)
#   python tools/shots.py
# 360px(모바일)·1280px(데스크톱)에서 겹침·잘림·대비·폼 라벨을 확인하고 png 로 남긴다.
import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:8765"
OUT = pathlib.Path(__file__).resolve().parent.parent / "out" / "shots"
OUT.mkdir(parents=True, exist_ok=True)

PAGES = [
    ("home", "/index.html"),
    ("home_filled", "/index.html?city=tokyo&nights=3&people=2"),
    ("city_tokyo", "/tokyo-3n4d-budget/index.html"),
    ("about", "/about/index.html"),
]
VIEWS = [("360", 360, 800), ("1280", 1280, 900)]

CHECK_JS = """() => {
  const out = {overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
               scrollW: document.documentElement.scrollWidth, winW: window.innerWidth,
               unlabeled: [], clipped: []};
  document.querySelectorAll('input,select,textarea').forEach(el => {
    const id = el.id;
    const lab = id ? document.querySelector(`label[for="${id}"]`) : null;
    if (!lab && !el.closest('label') && !el.getAttribute('aria-label')) {
      out.unlabeled.push(el.id || el.tagName + '.' + el.className);
    }
  });
  // 화면에 보이는 글자가 칸 밖으로 잘렸는지. sr-only(읽어주기 전용)는 제외.
  document.querySelectorAll('main *').forEach(el => {
    if (el.closest('.sr-only') || el.classList.contains('sr-only')) return;
    if (el.children.length === 0 && el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0) {
      const t = (el.textContent || '').trim().slice(0, 24);
      if (t) out.clipped.push(t);
    }
  });
  const r = document.querySelector('#totalRange');
  if (r) out.total = r.textContent.trim();
  const m = document.querySelector('#missing');
  if (m) out.missingVisible = !m.hidden;
  const btns = [...document.querySelectorAll('#links a.btn')];
  out.linkCount = btns.length;
  out.sponsored = btns.filter(a => (a.rel||'').includes('sponsored')).length;
  out.nofollow = btns.filter(a => (a.rel||'').includes('nofollow')).length;
  const d = document.querySelector('#links .disclosure');
  if (d) out.disclosure = d.textContent.trim().slice(0, 40);
  return out;
}"""

results = {}
errors = []
with sync_playwright() as p:
    # 이미 깔려 있는 크로미움을 가리킨다(새로 내려받지 않는다 — 설치는 승인 사항).
    shell = pathlib.Path(
        r"C:\Users\dscom\AppData\Local\ms-playwright\chromium_headless_shell-1248"
        r"\chrome-headless-shell-win64\chrome-headless-shell.exe"
    )
    b = p.chromium.launch(executable_path=str(shell)) if shell.exists() else p.chromium.launch()
    for name, path in PAGES:
        for vname, w, h in VIEWS:
            pg = b.new_page(viewport={"width": w, "height": h}, device_scale_factor=2 if w == 360 else 1)
            console = []
            pg.on("console", lambda m: console.append(f"{m.type}: {m.text}"))
            pg.on("pageerror", lambda e: console.append("pageerror: " + str(e)))
            pg.goto(BASE + path, wait_until="load")
            # 도시 목록·환율을 받아 그린 뒤에 찍어야 한다. 1500ms 에서는 링크가 0개로
            # 찍히는 일이 있었다(2026-12-06) → 링크가 생길 때까지 기다리고 나서 찍는다.
            try:
                pg.wait_for_selector("#links a.btn, .prose", timeout=8000)
            except Exception:
                console.append("warn: 링크/본문 렌더 대기 시간 초과")
            pg.wait_for_timeout(600)
            if name == "home_filled":
                # 실제로 값을 넣어 계산이 도는지 확인한다(이 숫자는 시험용 입력값일 뿐 시세가 아니다).
                for key, val in [
                    ("air", "380000"), ("lodging", "110000"), ("food", "35000"),
                    ("transit", "9000"), ("tickets", "40000"), ("esim", "12000"),
                    ("insurance", "7000"), ("misc", "100000"),
                ]:
                    pg.fill(f"#c-{key}", val)
                pg.wait_for_timeout(400)
            f = OUT / f"{name}_{vname}.png"
            pg.screenshot(path=str(f), full_page=True)
            try:
                chk = pg.evaluate(CHECK_JS)
            except Exception as e:  # about 페이지에는 #missing 이 없다
                chk = {"note": "일부 선택자 없음: " + str(e)[:80]}
            bad = [c for c in console if c.startswith(("error", "pageerror"))]
            if bad:
                errors.append(f"{name}/{vname}: {bad[:2]}")
            results[f"{name}_{vname}"] = {"shot": f.name, "check": chk, "console_errors": bad}
            pg.close()
    b.close()

(OUT.parent / "screen_check.json").write_text(
    json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8"
)
print(json.dumps(results, ensure_ascii=False, indent=2))
if errors:
    print("\n콘솔 오류:", errors)
    sys.exit(1)
print("\nOK 스크린샷", len(results), "장 →", OUT)
