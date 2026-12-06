/* 화면 조립 — 계산은 calc.js, 링크는 links.js 가 한다. 여기서는 값을 옮기고 그린다.
 * 개인정보: 서버로 아무것도 보내지 않는다. 입력값은 이 브라우저(localStorage)에만 남는다. */
import { ITEMS, STYLES, estimate, defaultRooms, won, toKrw } from './calc.js';
import { buildLinks, relFor, addDays, ymd } from './links.js';
import { AFFILIATE, DISCLOSURE, anyAffiliateOn } from '../config.js';

const $ = (s, r = document) => r.querySelector(s);
const LS_KEY = 'ttanaldon.v1';
const FX_URL = 'https://open.er-api.com/v6/latest/KRW';
const FX_SOURCE = 'https://www.exchangerate-api.com/docs/free';

let CITIES = [];
let fx = null; // { rates, updated }

/* ---------- 상태 ---------- */
function readState() {
  const q = new URLSearchParams(location.search);
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
  } catch {
    saved = {};
  }
  return {
    city: q.get('city') || saved.city || 'tokyo',
    people: q.get('people') || saved.people || 2,
    nights: q.get('nights') || saved.nights || 3,
    rooms: q.get('rooms') || saved.rooms || '',
    checkIn: q.get('date') || saved.checkIn || addDays(ymd(new Date()), 30),
    style: q.get('style') || saved.style || 'normal',
    costs: saved.costs || {},
    memo: saved.memo || '',
    checked: saved.checked || {},
  };
}

function save(s) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(s));
  } catch { /* 저장 못 해도 계산은 된다 */ }
}

/* ---------- 조건 줄 ---------- */
function renderConds(s) {
  const citySel = $('#city');
  citySel.innerHTML = CITIES.map((c) => `<option value="${c.id}">${c.ko} · ${c.country}</option>`).join('');
  citySel.value = CITIES.some((c) => c.id === s.city) ? s.city : CITIES[0].id;
  $('#people').value = s.people;
  $('#nights').value = s.nights;
  $('#rooms').value = s.rooms;
  $('#rooms').placeholder = defaultRooms(Number(s.people) || 1);
  $('#checkIn').value = s.checkIn;
  $('#styles').innerHTML = STYLES.map(
    (st) => `<label><input type="radio" name="style" value="${st.key}" ${st.key === s.style ? 'checked' : ''}>
      <span>${st.label}<span class="sr-only"> (${st.note})</span></span></label>`,
  ).join('');
}

/* ---------- 단가 입력 표 ---------- */
function renderCostTable(s) {
  $('#costBody').innerHTML = ITEMS.map(
    (it) => `<tr>
      <th scope="row"><label for="c-${it.key}">${it.label}</label></th>
      <td class="unitcell"><span class="qty">${it.unit}</span></td>
      <td><input id="c-${it.key}" data-cost="${it.key}" inputmode="numeric" autocomplete="off"
        placeholder="직접 입력" aria-label="${it.label} ${it.unit} 금액(원)" value="${s.costs[it.key] ?? ''}"></td>
      <td class="sub-amt" id="s-${it.key}">-</td>
    </tr>`,
  ).join('');
}

/* ---------- 결과 ---------- */
function renderResult(r) {
  ITEMS.forEach((it) => {
    const row = r.rows.find((x) => x.key === it.key);
    const cell = document.getElementById('s-' + it.key);
    cell.textContent = row.unitCost ? `${won(row.subtotal)}` : '-';
    cell.title = row.unitCost ? `${won(row.unitCost)} × ${row.qty}` : '입력 안 함';
  });

  const rangeEl = $('#totalRange');
  if (r.buffer === 0) rangeEl.textContent = won(r.total);
  else rangeEl.textContent = `${won(r.low)} ~ ${won(r.high)}`;

  $('#totalMid').textContent =
    r.buffer === 0 ? '입력값 그대로' : `입력값 합계 ${won(r.total)} 기준 ±${Math.round(r.buffer * 100)}%`;
  $('#perPerson').textContent = won(r.perPerson);
  $('#tripShape').textContent = `${r.people}명 · ${r.nights}박 ${r.days}일 · ${r.rooms}실`;

  const miss = $('#missing');
  if (r.missing.length) {
    const names = r.missing.map((k) => ITEMS.find((i) => i.key === k).label).join(', ');
    miss.innerHTML = `<b>아직 안 넣은 항목 ${r.missing.length}개</b> — ${names}. 이 항목은 0원으로 계산됩니다. 평균값을 임의로 채우지 않습니다.`;
    miss.hidden = false;
  } else {
    miss.hidden = true;
  }
}

/* ---------- 예약 검색 링크 ---------- */
function renderLinks(city, s) {
  let links;
  try {
    links = buildLinks(city, {
      checkIn: s.checkIn,
      nights: Number(s.nights) || 0,
      people: Number(s.people) || 1,
      rooms: Number(s.rooms) || defaultRooms(Number(s.people) || 1),
    });
  } catch (e) {
    $('#links').innerHTML = `<p class="sub">날짜를 확인해 주세요 (${e.message})</p>`;
    return;
  }
  const groups = [...new Set(links.map((l) => l.group))];
  $('#links').innerHTML =
    groups
      .map(
        (g) => `<div class="linkgroup"><h3>${g}</h3><div class="btns">${links
          .filter((l) => l.group === g)
          .map(
            (l) =>
              `<a class="btn" href="${l.url}" target="_blank" rel="${relFor(l)}">${l.name}${
                l.affiliate ? '<span class="tag">제휴</span>' : l.note ? `<span class="tag">${l.note}</span>` : ''
              }</a>`,
          )
          .join('')}</div></div>`,
      )
      .join('') +
    `<p class="disclosure">${anyAffiliateOn(AFFILIATE) ? DISCLOSURE.disclosure : DISCLOSURE.pending}</p>`;
}

/* ---------- 환율 ---------- */
function renderFx(city) {
  const el = $('#fx');
  if (!fx || !fx.rates || !fx.rates[city.currency]) {
    el.innerHTML = `환율을 불러오지 못했습니다. 직접 메모에 적어 두세요. (출처 후보: <a href="${FX_SOURCE}" rel="nofollow noopener" target="_blank">exchangerate-api 무료 엔드포인트</a>)`;
    return;
  }
  const rate = fx.rates[city.currency];
  const krwPer1000 = toKrw(1000, rate);
  el.innerHTML = `1,000 ${city.currency} ≈ <b>${won(krwPer1000)}</b>
    <span class="asof">· ${fx.updated} 갱신 · 출처 <a href="${FX_SOURCE}" rel="nofollow noopener" target="_blank">exchangerate-api(무료·키 없음)</a></span>`;
}

async function loadFx() {
  try {
    const res = await fetch(FX_URL, { cache: 'no-store' });
    const j = await res.json();
    if (j && j.result === 'success' && j.rates) {
      fx = { rates: j.rates, updated: (j.time_last_update_utc || '').replace(' +0000', ' UTC') };
    }
  } catch { /* 환율 못 받아도 계산은 된다 */ }
}

/* ---------- 준비물 체크리스트 ---------- */
export function checklistFor(month, nights, country = '') {
  const base = [
    '여권(남은 유효기간 6개월 이상)',
    '항공권·숙소 예약 확인서(캡처)',
    '해외결제 되는 카드 + 현지 통화 소액',
    '여행자보험 증서',
    '휴대폰 eSIM·로밍 준비',
    '멀티 어댑터 / 충전기',
    '보조배터리(기내 휴대만)',
    '상비약(소화·해열·밴드)',
    '공항 가는 교통편 예약',
  ];
  const season =
    [12, 1, 2].includes(month)
      ? ['방한 외투·장갑·목도리', '핫팩', '보습 제품']
      : [6, 7, 8].includes(month)
        ? ['자외선 차단제·모자', '수영복·샌들', '벌레 기피제', '우산(우기 대비)']
        : ['얇은 겉옷(일교차)', '접이식 우산'];
  const dur = nights >= 5
    ? ['세탁 세제 소분', '접이식 보조 가방', '여분 양말·속옷']
    : ['기내 수하물만으로 가능한지 확인', '액체류 100ml 이하로 소분'];
  return [...base, ...season, ...dur];
}

function renderChecklist(s, city) {
  const month = Number(ymd(s.checkIn).slice(5, 7));
  const items = checklistFor(month, Number(s.nights) || 0, city.country);
  $('#checklist').innerHTML = items
    .map(
      (t, i) =>
        `<li><label><input type="checkbox" data-chk="${i}" ${s.checked[month + '|' + i] ? 'checked' : ''}>${t}</label></li>`,
    )
    .join('');
  $('#chkNote').textContent = `출발 ${month}월 · ${s.nights}박 기준. 열대 지역(동남아·괌)은 우기와 햇볕 대비를 먼저 보세요.`;
}

/* ---------- 묶기 ---------- */
function collect() {
  const s = {
    city: $('#city').value,
    people: $('#people').value,
    nights: $('#nights').value,
    rooms: $('#rooms').value,
    checkIn: $('#checkIn').value,
    style: ($('input[name=style]:checked') || {}).value || 'normal',
    costs: {},
    memo: $('#memo').value,
    checked: readState().checked,
  };
  document.querySelectorAll('[data-cost]').forEach((el) => {
    s.costs[el.dataset.cost] = el.value;
  });
  return s;
}

function draw() {
  const s = collect();
  const city = CITIES.find((c) => c.id === s.city) || CITIES[0];
  $('#rooms').placeholder = defaultRooms(Number(s.people) || 1);
  let r;
  try {
    r = estimate({ people: s.people, nights: s.nights, rooms: s.rooms, style: s.style, costs: s.costs });
    $('#err').hidden = true;
  } catch (e) {
    $('#err').textContent = e.message;
    $('#err').hidden = false;
    return;
  }
  renderResult(r);
  renderLinks(city, s);
  renderFx(city);
  renderChecklist(s, city);
  save(s);
  $('#asof').textContent = `계산 기준일 ${ymd(new Date())} · 모든 금액은 내가 넣은 값으로만 계산한 예상치이며 실제와 다를 수 있습니다.`;
}

async function main() {
  const res = await fetch(new URL('../data/cities.json', import.meta.url));
  CITIES = (await res.json()).cities;
  const s = readState();
  renderConds(s);
  renderCostTable(s);
  $('#memo').value = s.memo;
  await loadFx();
  draw();

  $('#form').addEventListener('input', (e) => {
    if (e.target.dataset.chk !== undefined) {
      const month = Number(ymd($('#checkIn').value || ymd(new Date())).slice(5, 7));
      const st = readState();
      st.checked[month + '|' + e.target.dataset.chk] = e.target.checked;
      save({ ...collect(), checked: st.checked });
      return;
    }
    draw();
  });
  $('#chkReset').addEventListener('click', () => {
    save({ ...collect(), checked: {} });
    draw();
  });
}

main();
