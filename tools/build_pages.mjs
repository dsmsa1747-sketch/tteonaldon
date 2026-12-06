/* 도시별 정적 페이지 생성 — 검색 유입용.
 *   node tools/build_pages.mjs            (생성)
 *   node tools/build_pages.mjs --check    (생성 안 하고 점검만)
 * 금액은 한 줄도 쓰지 않는다. 출처 없는 수치를 정적 페이지에 박으면 그게 바로 지어낸 평균값이 된다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ITEMS } from '../assets/calc.js';
import { AFFILIATE, DISCLOSURE, anyAffiliateOn } from '../config.js';

// 새 페이지는 고지를 본문 첫 부분에도 정적으로 박는다(JS 없이도 보이게).
const DISCLOSURE_TOP = anyAffiliateOn(AFFILIATE) ? DISCLOSURE.disclosure : DISCLOSURE.pending;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// 배포 도메인. 자체 도메인이 생기면 SITE_URL 환경변수로 덮어쓴다.
const SITE = process.env.SITE_URL || 'https://dsmsa1747-sketch.github.io/tteonaldon';
const NIGHTS = 3;
const check = process.argv.includes('--check');

const { cities } = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/cities.json'), 'utf8'));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function slug(city, nights) {
  return `${city.id}-${nights}n${nights + 1}d-budget`;
}

function page(city) {
  const d = NIGHTS + 1;
  const title = `${city.ko} ${NIGHTS}박${d}일 여행 경비 — 항목별로 직접 계산 | 떠날돈`;
  const desc = `${city.ko} ${NIGHTS}박${d}일 예산을 항공·숙박·식비·교통·입장료·통신·보험 항목으로 나눠 계산합니다. 평균값을 지어내지 않고, 예약 사이트에서 확인한 실제 금액을 넣어 계산합니다.`;
  const rows = ITEMS.map(
    (it) => `<li><b>${it.label}</b> — ${it.unit} 금액을 넣으면 ${
      it.key === 'lodging' ? '박수 × 객실수' : it.key === 'misc' ? '그대로' : it.unit.includes('1일') ? '인원 × 일수' : '인원'
    } 만큼 곱해집니다.</li>`,
  ).join('\n        ');

  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}/${slug(city, NIGHTS)}/">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="article">
<link rel="stylesheet" href="../assets/style.css">
</head>
<body>
<header class="topbar">
  <div class="in">
    <div class="wordmark">떠날<span>돈</span></div>
    <div class="tagline">여행 경비 계산기</div>
    <nav><a href="../">계산기</a><a href="../about/">설명</a></nav>
  </div>
</header>

<main>
  <article class="prose">
    <h1>${esc(city.ko)} ${NIGHTS}박${d}일 여행 경비, 항목별로 직접 계산하기</h1>
    <p class="lead">${esc(city.ko)}(${esc(city.country)}) ${NIGHTS}박${d}일 예산을 한 번에 어림하지 않고,
      항공·숙박·식비·교통·입장료·통신·보험으로 나눠서 계산합니다.
      <b>이 페이지에는 평균 경비 금액이 적혀 있지 않습니다.</b> 출처를 댈 수 있는 값만 쓴다는 원칙 때문입니다 —
      항공·숙박 가격은 날짜마다 달라서 지금 검색한 값이 가장 정확합니다.</p>

    <h2>순서</h2>
    <ol>
      <li>아래 「예약 검색」에서 ${esc(city.ko)} 항공권·숙소 가격을 확인합니다.</li>
      <li><a href="../?city=${city.id}&amp;nights=${NIGHTS}">계산기</a>에 그 금액을 넣습니다.</li>
      <li>식비·교통은 1인 1일 기준으로 넣으면 인원과 일수만큼 자동으로 곱해집니다.</li>
      <li>여행 스타일(알뜰·보통·여유)로 ±여유 폭을 정해 범위로 봅니다.</li>
    </ol>

    <h2>계산 항목 ${ITEMS.length}가지</h2>
    <ul>
        ${rows}
    </ul>

    <h2>${esc(city.ko)} 기본 정보</h2>
    <ul>
      <li>현지 통화: <b>${esc(city.currency)}</b> — 계산기 오른쪽에서 1,000 ${esc(city.currency)}가 몇 원인지 바로 봅니다(환율 출처 표기).</li>
      <li>대표 공항 코드: <b>${esc(city.airport)}</b></li>
      <li>숙박 수량은 <b>박수 × 객실수</b>로 계산합니다. 3명 이상이면 객실수를 꼭 확인하세요(기본값은 2명당 1실).</li>
    </ul>

    <h2>예약 검색</h2>
    <p class="sub">${esc(city.ko)} · 2명 · ${NIGHTS}박 · 출발일은 오늘부터 30일 뒤로 채워 둡니다. 날짜를 바꾸려면 계산기에서 고르세요.</p>
    <div id="links" data-ko="${esc(city.ko)}" data-search="${esc(city.searchText)}" data-airport="${esc(city.airport)}" data-nights="${NIGHTS}"></div>

    <h2>경비 계산기로</h2>
    <p><a class="btn" href="../?city=${city.id}&amp;nights=${NIGHTS}">${esc(city.ko)} ${NIGHTS}박${d}일 경비 계산하기</a></p>
  </article>
</main>

<footer>
  <div class="in">
    <p>금액은 모두 이용자가 입력한 값으로 계산한 예상치이며 실제와 다를 수 있습니다. 가격·예약 조건은 각 예약 사이트에서 결정됩니다.</p>
    <p>개인정보를 수집하지 않습니다. 입력값은 이 브라우저에만 저장됩니다.</p>
    <p><a href="../">계산기</a><a href="../about/">사이트 설명</a></p>
  </div>
</footer>
<script type="module" src="../assets/citypage.js"></script>
</body>
</html>
`;
}

function aboutPage() {
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>사이트 설명 — 떠날돈 여행 경비 계산기</title>
<meta name="description" content="떠날돈은 이용자가 넣은 금액만으로 여행 경비를 계산합니다. 평균값을 지어내지 않고, 제휴 링크 여부를 사실대로 표시합니다.">
<link rel="canonical" href="${SITE}/about/">
<link rel="stylesheet" href="../assets/style.css">
</head>
<body>
<header class="topbar"><div class="in">
  <div class="wordmark">떠날<span>돈</span></div><div class="tagline">여행 경비 계산기</div>
  <nav><a href="../">계산기</a></nav>
</div></header>
<main><article class="prose">
  <h1>이 사이트가 하는 일과 하지 않는 일</h1>
  <h2>하는 일</h2>
  <ul>
    <li>도시·인원·박수·출발일을 받아 항목별 수량을 계산하고, 이용자가 넣은 단가를 곱해 합계와 1인당 금액을 보여 줍니다.</li>
    <li>예약 사이트의 일반 검색 화면으로 도시·날짜·인원을 채워 보내 줍니다.</li>
    <li>환율은 키 없이 공개된 무료 엔드포인트에서 받아 오고, 갱신 시각과 출처를 함께 표시합니다.</li>
  </ul>
  <h2>하지 않는 일</h2>
  <ul>
    <li><b>평균 경비를 지어내지 않습니다.</b> 출처를 댈 수 없는 금액은 화면에 쓰지 않고 입력 칸으로 둡니다.</li>
    <li>예약을 중개하지 않습니다. 결제·취소·환불은 각 예약 사이트의 조건을 따릅니다.</li>
    <li>개인정보를 수집하지 않습니다. 입력한 금액·메모·체크 표시는 브라우저(localStorage)에만 저장되며 서버로 전송되지 않습니다. 회원가입도 없습니다.</li>
  </ul>
  <h2>제휴 링크</h2>
  <p id="aff-state">확인 중…</p>
  <p>제휴가 켜진 링크에는 「제휴」 표시가 붙고 <code>rel="sponsored nofollow"</code>가 적용됩니다.
     제휴 여부는 보여 주는 가격에 영향을 주지 않습니다.</p>
</article></main>
<footer><div class="in"><p><a href="../">계산기로</a></p></div></footer>
<script type="module">
  import { AFFILIATE, DISCLOSURE, anyAffiliateOn } from '../config.js';
  document.getElementById('aff-state').textContent = anyAffiliateOn(AFFILIATE) ? DISCLOSURE.disclosure : DISCLOSURE.pending;
</script>
</body>
</html>
`;
}

/* ── 「꼭 갈 곳」 페이지 — 영상 한 편과 1:1. 금액·운영시간은 한 줄도 쓰지 않는다. ───── */
function spotsPage(set, city) {
  const url = `${SITE}/spots/${set.id}/`;
  const rows = set.spots.map((s) => `      <li>
        <b>${esc(s.ko)}</b> <span class="sub">${esc(s.en)}</span>
        <div>${esc(s.line)}</div>
        <div class="sub">입장료·운영시간은 공식 사이트에서 확인하세요 —
          <a href="${esc(s.official)}" target="_blank" rel="nofollow noopener">공식 사이트</a>${
            s.officialNote ? ` (${esc(s.officialNote)})` : ''
          } · 링크 확인일 ${esc(s.officialCheckedAt)}</div>
      </li>`).join('\n');

  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(set.title)} — 공식 사이트 링크와 예약 검색 | 떠날돈</title>
<meta name="description" content="${esc(set.title)}. ${esc(set.lead)}">
<link rel="canonical" href="${url}">
<meta property="og:title" content="${esc(set.title)}">
<meta property="og:description" content="${esc(set.lead)}">
<meta property="og:type" content="article">
<link rel="stylesheet" href="../../assets/style.css">
</head>
<body>
<header class="topbar"><div class="in">
  <div class="wordmark">떠날<span>돈</span></div><div class="tagline">여행 경비 계산기</div>
  <nav><a href="../../">계산기</a><a href="../../deals/">이달의 공식 할인</a><a href="../../about/">설명</a></nav>
</div></header>

<main><article class="prose">
  <h1>${esc(set.title)}</h1>
  <p class="lead">${esc(set.lead)}</p>
  <p class="disclosure">${DISCLOSURE_TOP}</p>
  <p class="notice"><b>이 페이지에는 입장료·운영시간 숫자가 없습니다.</b>
     바뀌는 값이라 공식 사이트에서 확인한 값만 쓰기로 했고, 아직 확인하지 않았습니다.
     각 장소의 「공식 사이트」 링크로 바로 확인하세요.</p>

  <h2>가는 곳 ${set.spots.length}곳</h2>
  <ul class="spots">
${rows}
  </ul>

  <h2>${esc(set.ko)} 예약 검색</h2>
  <p class="sub">${esc(set.ko)} · 2명 · ${NIGHTS}박 · 출발일은 오늘부터 30일 뒤로 채워 둡니다.</p>
  <div id="links" data-ko="${esc(city.ko)}" data-search="${esc(city.searchText)}" data-airport="${esc(city.airport)}" data-nights="${NIGHTS}"></div>

  <h2>경비 계산</h2>
  <p><a class="btn" href="../../?city=${city.id}&amp;nights=${NIGHTS}">${esc(city.ko)} ${NIGHTS}박${NIGHTS + 1}일 경비 계산하기</a></p>
</article></main>

<footer><div class="in">
  <p>일부 링크는 제휴 링크이며 예약 시 운영자가 수수료를 받을 수 있습니다. 가격·예약 조건은 각 예약 사이트에서 결정됩니다.</p>
  <p><a href="../../">계산기</a><a href="../../deals/">이달의 공식 할인</a><a href="../../about/">사이트 설명</a></p>
</div></footer>
<script type="module" src="../../assets/citypage.js"></script>
</body>
</html>
`;
}

/* ── 「이달의 공식 할인」 — 만료일이 지난 항목은 빌드 때와 화면에서 두 번 걸러 숨긴다. ─── */
function dealsPage(deals) {
  const today = new Date().toISOString().slice(0, 10);
  const live = (deals.deals || []).filter((d) => d.expires && d.expires >= today);
  const log = (deals.checkLog || []).map((c) => `      <li><b>${esc(c.merchant)}</b> — ${esc(c.result)}: ${esc(c.reason)} <span class="sub">(확인일 ${esc(c.checkedAt)})</span></li>`).join('\n');
  const rows = live.map((d) => `      <tr data-expires="${esc(d.expires)}">
        <td>${esc(d.merchant)}</td><td>${esc(d.title)}</td>
        <td>${d.code ? `<code>${esc(d.code)}</code>` : '코드 없음'}</td>
        <td>${esc(d.conditions || '')}</td><td>${esc(d.expires)}</td>
        <td><a href="${esc(d.officialUrl)}" target="_blank" rel="nofollow noopener">공식 페이지</a></td>
      </tr>`).join('\n');

  const empty = `<p class="notice"><b>지금 확인된 공식 할인이 없습니다.</b>
     제휴사가 자기 공식 페이지에 올린 프로모션만 여기에 싣습니다.
     출처를 댈 수 없는 코드는 올리지 않습니다. 확인 시도 기록은 아래에 있습니다.</p>`;

  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>이달의 공식 할인 — 제휴사 공식 페이지에서 확인한 것만 | 떠날돈</title>
<meta name="description" content="아고다·마이리얼트립·익스피디아가 공식 페이지에 올린 프로모션만 모읍니다. 출처 불명 할인코드는 싣지 않고, 만료된 항목은 자동으로 숨깁니다.">
<link rel="canonical" href="${SITE}/deals/">
<meta property="og:title" content="이달의 공식 할인 — 떠날돈">
<meta property="og:description" content="제휴사 공식 페이지에 실린 프로모션만. 만료일 표기.">
<link rel="stylesheet" href="../assets/style.css">
</head>
<body>
<header class="topbar"><div class="in">
  <div class="wordmark">떠날<span>돈</span></div><div class="tagline">여행 경비 계산기</div>
  <nav><a href="../">계산기</a><a href="../about/">설명</a></nav>
</div></header>

<main><article class="prose">
  <h1>이달의 공식 할인</h1>
  <p class="lead">제휴사가 <b>자기 공식 페이지에 올린</b> 프로모션만 싣습니다.
     코드·조건·만료일·공식 주소를 같이 적고, <b>만료일이 지나면 자동으로 사라집니다.</b></p>
  <p class="disclosure">${DISCLOSURE_TOP}</p>
  ${live.length ? `<table class="deals"><thead><tr><th>제휴사</th><th>내용</th><th>코드</th><th>조건</th><th>만료</th><th>출처</th></tr></thead><tbody>
${rows}
  </tbody></table>` : empty}

  <h2>확인 기록 (${esc(deals.checkedAt)})</h2>
  <ul>
${log || '      <li>기록 없음</li>'}
  </ul>

  <h2>이 페이지의 원칙</h2>
  <ul>
    <li>코드를 지어내지 않습니다. 커뮤니티·블로그에 떠도는 출처 불명 코드를 옮기지 않습니다.</li>
    <li>「최저가」·「무조건」·「보장」 같은 말을 쓰지 않습니다.</li>
    <li>할인 적용 여부와 최종 가격은 예약 사이트에서 결정됩니다.</li>
  </ul>
</article></main>

<footer><div class="in">
  <p>일부 링크는 제휴 링크이며 예약 시 운영자가 수수료를 받을 수 있습니다.</p>
  <p><a href="../">계산기</a><a href="../about/">사이트 설명</a></p>
</div></footer>
<script>
/* 빌드 뒤 날짜가 지나도 만료 항목이 남지 않게 화면에서 한 번 더 지운다. */
(function () {
  var t = new Date().toISOString().slice(0, 10);
  document.querySelectorAll('tr[data-expires]').forEach(function (tr) {
    if (tr.dataset.expires < t) tr.remove();
  });
  var tb = document.querySelector('table.deals tbody');
  if (tb && !tb.children.length) document.querySelector('table.deals').remove();
})();
</script>
</body>
</html>
`;
}

function sitemap(slugs, extra = []) {
  const urls = ['', 'about/', ...extra, ...slugs.map((s) => s + '/')];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${SITE}/${u}</loc></url>`).join('\n')}
</urlset>
`;
}

const spots = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/spots.json'), 'utf8'));
const deals = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/deals.json'), 'utf8'));
const extraUrls = ['deals/', ...spots.sets.map((s) => `spots/${s.id}/`)];

const slugs = cities.map((c) => slug(c, NIGHTS));
if (check) {
  const want = [...slugs, 'deals', ...spots.sets.map((s) => `spots/${s.id}`)];
  const missing = want.filter((s) => !fs.existsSync(path.join(ROOT, s, 'index.html')));
  console.log(`페이지 ${want.length}개(도시 ${cities.length} + 꼭갈곳 ${spots.sets.length} + 할인 1) / 생성됨 ${want.length - missing.length} / 없음 ${missing.length}`);
  // 할인 데이터에 만료일 없는 항목이 섞이면 화면에 영원히 남으니 여기서 막는다.
  const bad = (deals.deals || []).filter((d) => !d.expires || !d.officialUrl);
  if (bad.length) {
    console.log(`할인 항목 ${bad.length}건에 만료일 또는 공식 URL 이 없습니다.`);
    process.exit(1);
  }
  if (missing.length) {
    console.log('없는 페이지: ' + missing.join(', '));
    process.exit(1);
  }
} else {
  for (const c of cities) {
    const dir = path.join(ROOT, slug(c, NIGHTS));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), page(c), 'utf8');
  }
  fs.mkdirSync(path.join(ROOT, 'about'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'about/index.html'), aboutPage(), 'utf8');

  for (const set of spots.sets) {
    const city = cities.find((c) => c.id === set.cityId);
    if (!city) throw new Error(`spots.json: 모르는 도시 id ${set.cityId}`);
    const dir = path.join(ROOT, 'spots', set.id);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), spotsPage(set, city), 'utf8');
  }
  fs.mkdirSync(path.join(ROOT, 'deals'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'deals/index.html'), dealsPage(deals), 'utf8');

  fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sitemap(slugs, extraUrls), 'utf8');
  fs.writeFileSync(path.join(ROOT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`, 'utf8');
  console.log(`도시 페이지 ${cities.length}개 + about + sitemap.xml + robots.txt 생성`);
  console.log(`SITE_URL=${SITE} (배포 도메인 정해지면 SITE_URL 환경변수로 다시 빌드)`);
}
