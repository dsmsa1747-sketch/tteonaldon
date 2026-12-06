/* 자체검사 — 프레임워크 없이 node 로 바로 돈다.
 *   node test/test_calc.mjs
 * 계산 로직 + 링크 생성 문자열을 확인한다. 네트워크는 쓰지 않는다(링크 실제 응답은 tools/check_links.mjs).
 */
import assert from 'node:assert/strict';
import { estimate, days, defaultRooms, bufferOf, toKrw, won, ITEMS, STYLES } from '../assets/calc.js';
import { buildLinks, linkprice, ymd, addDays, relFor } from '../assets/links.js';
import { AFFILIATE, anyAffiliateOn } from '../config.js';

let pass = 0;
const fails = [];
function t(name, fn) {
  try {
    fn();
    pass += 1;
    console.log(`  ok  ${name}`);
  } catch (e) {
    fails.push(`${name}: ${e.message}`);
    console.log(`  FAIL ${name} — ${e.message}`);
  }
}

const C = {
  air: 400000, lodging: 120000, food: 40000, transit: 10000,
  tickets: 50000, esim: 12000, insurance: 8000, misc: 100000,
};
const city = { id: 'tokyo', ko: '도쿄', searchText: 'Tokyo', airport: 'NRT' };

/* 제휴로 감싼 링크는 실제 목적지가 tu= 안에 들어간다. 목적지 쪽을 검사할 때 쓴다. */
const targetOf = (url) => {
  const m = /[?&]tu=([^&]+)/.exec(url);
  return m ? decodeURIComponent(m[1]) : url;
};

console.log('— 계산 —');

t('T01 일수 = 박수+1', () => assert.equal(days(3), 4));
t('T02 0박은 1일', () => assert.equal(days(0), 1));

t('T03 객실수 기본값 = 올림(인원/2)', () => {
  assert.equal(defaultRooms(1), 1);
  assert.equal(defaultRooms(2), 1);
  assert.equal(defaultRooms(3), 2);
  assert.equal(defaultRooms(5), 3);
});

t('T04 2인 3박 합계가 항목별 수량대로 맞는다', () => {
  const r = estimate({ people: 2, nights: 3, style: 'tight', costs: C });
  const g = (k) => r.rows.find((x) => x.key === k);
  assert.equal(g('air').qty, 2);            // 1인 왕복 × 2인
  assert.equal(g('lodging').qty, 3);        // 3박 × 1실
  assert.equal(g('food').qty, 8);           // 2인 × 4일
  assert.equal(g('transit').qty, 8);
  assert.equal(g('tickets').qty, 2);
  assert.equal(g('esim').qty, 2);
  assert.equal(g('insurance').qty, 2);
  assert.equal(g('misc').qty, 1);
  const expect = 400000 * 2 + 120000 * 3 + 40000 * 8 + 10000 * 8 + 50000 * 2 + 12000 * 2 + 8000 * 2 + 100000;
  assert.equal(r.total, expect);
});

t('T05 알뜰(여유 0%) 은 범위가 합계와 같다', () => {
  const r = estimate({ people: 2, nights: 3, style: 'tight', costs: C });
  assert.equal(r.low, r.total);
  assert.equal(r.high, r.total);
});

t('T06 보통 = ±10%', () => {
  const r = estimate({ people: 1, nights: 1, style: 'normal', costs: { air: 100000 } });
  assert.equal(r.total, 100000);
  assert.equal(r.low, 90000);
  assert.equal(r.high, 110000);
});

t('T07 여유 = ±25%', () => {
  const r = estimate({ people: 1, nights: 1, style: 'relax', costs: { air: 100000 } });
  assert.equal(r.low, 75000);
  assert.equal(r.high, 125000);
});

t('T08 1인당 금액', () => {
  const r = estimate({ people: 4, nights: 0, style: 'tight', costs: { air: 100000 } });
  assert.equal(r.total, 400000);
  assert.equal(r.perPerson, 100000);
});

t('T09 빈칸은 0 으로 두고 missing 에 남는다 (지어내지 않는다)', () => {
  const r = estimate({ people: 1, nights: 2, style: 'tight', costs: { air: 300000 } });
  assert.equal(r.total, 300000);
  assert.equal(r.missing.length, ITEMS.length - 1);
  assert.ok(r.missing.includes('lodging'));
});

t('T10 전부 빈칸이면 합계 0 · missing 전 항목', () => {
  const r = estimate({ people: 2, nights: 2 });
  assert.equal(r.total, 0);
  assert.equal(r.missing.length, ITEMS.length);
});

t('T11 객실수 직접 지정이 숙박 수량에 반영', () => {
  const r = estimate({ people: 4, nights: 2, rooms: 2, style: 'tight', costs: { lodging: 100000 } });
  assert.equal(r.total, 400000); // 2박 × 2실
});

t('T12 쉼표 섞인 숫자 입력 허용', () => {
  const r = estimate({ people: '2', nights: '3', style: 'tight', costs: { air: '1,000,000' } });
  assert.equal(r.total, 2000000);
});

t('T13 소수 금액은 원 단위로 반올림', () => {
  const r = estimate({ people: 1, nights: 0, style: 'tight', costs: { food: '1234.6' } });
  assert.equal(r.total, 1235);
});

t('T14 인원 0 은 거부', () => assert.throws(() => estimate({ people: 0, nights: 1 }), /인원/));
t('T15 박수 음수는 거부', () => assert.throws(() => estimate({ people: 1, nights: -1 }), /박수/));
t('T16 인원 소수는 거부', () => assert.throws(() => estimate({ people: 1.5, nights: 1 }), /인원/));
t('T17 음수 금액은 거부', () =>
  assert.throws(() => estimate({ people: 1, nights: 1, costs: { air: -100 } }), /0 이상/));
t('T18 숫자가 아닌 금액은 거부', () =>
  assert.throws(() => estimate({ people: 1, nights: 1, costs: { air: '삼만원' } }), /숫자만/));
t('T19 없는 스타일은 거부', () =>
  assert.throws(() => estimate({ people: 1, nights: 1, style: 'vip' }), /style/));
t('T20 인원 상한(20) 초과 거부', () => assert.throws(() => estimate({ people: 21, nights: 1 }), /인원/));

t('T21 스타일 버퍼값', () => {
  assert.equal(bufferOf('tight'), 0);
  assert.equal(bufferOf('normal'), 0.1);
  assert.equal(bufferOf('relax'), 0.25);
  assert.equal(STYLES.length, 3);
});

t('T22 현지통화 → 원 환산 (rate = 1원당 현지통화)', () => {
  assert.equal(toKrw(1000, 0.1), 10000); // 1000엔, 1원=0.1엔 → 10,000원
  assert.equal(toKrw(1000, 0), null);
  assert.equal(toKrw('abc', 0.1), null);
});

t('T23 금액 표기', () => {
  assert.equal(won(1234567), '1,234,567원');
  assert.equal(won(null), '-');
});

t('T24 합계는 항목 소계의 합과 어긋나지 않는다', () => {
  const r = estimate({ people: 3, nights: 5, style: 'relax', costs: C });
  assert.equal(r.total, r.rows.reduce((s, x) => s + x.subtotal, 0));
  assert.ok(r.low <= r.total && r.total <= r.high);
});

console.log('— 링크 —');

t('T25 날짜 형식 검사', () => {
  assert.equal(ymd('2026-12-20'), '2026-12-20');
  assert.throws(() => ymd('20261220'), /YYYY-MM-DD/);
  assert.equal(ymd(new Date(2026, 11, 20)), '2026-12-20');
});

t('T26 날짜 더하기(월 넘김)', () => {
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(addDays('2026-02-27', 2), '2026-03-01');
});

t('T27 링크 9개 생성 · 도시·날짜·인원이 들어간다', () => {
  const links = buildLinks(city, { checkIn: '2026-12-20', nights: 3, people: 2, rooms: 1 });
  assert.equal(links.length, 9);   // 2026-12-06 익스피디아 자리 추가
  const agoda = targetOf(links.find((l) => l.name === '아고다').url);
  assert.ok(agoda.includes('textToSearch=Tokyo'));
  assert.ok(agoda.includes('checkIn=2026-12-20'));
  assert.ok(agoda.includes('los=3'));
  assert.ok(agoda.includes('adults=2'));
  const booking = links.find((l) => l.name === '부킹닷컴');
  assert.ok(booking.url.includes('checkin=2026-12-20'));
  assert.ok(booking.url.includes('checkout=2026-12-23'));
});

t('T28 현재 설정 = 아고다·마이리얼트립만 제휴 · 매체코드 A100711227', () => {
  assert.equal(anyAffiliateOn(AFFILIATE), true);
  assert.equal(AFFILIATE.linkprice.affiliateId, 'A100711227');
  const links = buildLinks(city, { checkIn: '2026-12-20', nights: 3, people: 2, rooms: 1 });
  const aff = links.filter((l) => l.affiliate);
  assert.deepEqual(aff.map((l) => l.name).sort(), ['마이리얼트립', '아고다']);
  const agoda = aff.find((l) => l.name === '아고다');
  assert.ok(agoda.url.startsWith('https://click.linkprice.com/click.php?m=agoda&a=A100711227'));
  assert.ok(agoda.url.includes('tu=https%3A%2F%2Fwww.agoda.com'));
  assert.equal(relFor(agoda), 'sponsored nofollow noopener');
  const mrt = aff.find((l) => l.name === '마이리얼트립');
  assert.ok(mrt.url.startsWith('https://click.linkprice.com/click.php?m=myrealtrip&a=A100711227'));
  // 오라이몰 매체코드가 섞여 들어가지 않는다
  assert.ok(links.every((l) => !l.url.includes('A100705491')));
});

t('T28d 익스피디아 — tpid 가 비면 일반 링크, 넣으면 제휴 링크', () => {
  const trip = { checkIn: '2026-12-20', nights: 3, people: 2, rooms: 1 };
  const off = buildLinks(city, trip).find((l) => l.name === '익스피디아');
  assert.equal(off.affiliate, false);
  assert.ok(!off.url.includes('tpid='));
  assert.equal(relFor(off), 'nofollow noopener');
  assert.match(off.note, /링크 빌더/);

  const cfg = JSON.parse(JSON.stringify(AFFILIATE));
  cfg.expedia = { enabled: true, tpid: 'TEST123', clickref: 'tteonaldon' };
  const on = buildLinks(city, trip, cfg).find((l) => l.name === '익스피디아');
  assert.equal(on.affiliate, true);
  assert.ok(on.url.includes('tpid=TEST123'));
  assert.ok(on.url.includes('clickref=tteonaldon'));
  assert.equal(relFor(on), 'sponsored nofollow noopener');
});

t('T28b 꺼진 머천트(호텔스닷컴) = 일반 링크 · 제휴 표시 없음 · 준비 중 문구', () => {
  const links = buildLinks(city, { checkIn: '2026-12-20', nights: 3, people: 2, rooms: 1 });
  const h = links.find((l) => l.name === '호텔스닷컴');
  assert.equal(h.affiliate, false);
  assert.ok(!h.url.includes('linkprice'));
  assert.ok(h.url.startsWith('https://kr.hotels.com/'));
  assert.equal(relFor(h), 'nofollow noopener');
  assert.match(h.note, /제휴 준비 중/);
});

t('T28c 머천트별로 따로 끈다 — 아고다만 끄면 마이리얼트립은 그대로', () => {
  const cfg = JSON.parse(JSON.stringify(AFFILIATE));
  cfg.linkprice.merchants.agoda.enabled = false;
  const links = buildLinks(city, { checkIn: '2026-12-20', nights: 3, people: 2, rooms: 1 }, cfg);
  assert.deepEqual(links.filter((l) => l.affiliate).map((l) => l.name), ['마이리얼트립']);
  assert.equal(anyAffiliateOn(cfg), true);
});

t('T29 전부 끄면 제휴 0개 · 고지는 준비 중으로 돌아간다', () => {
  const off = JSON.parse(JSON.stringify(AFFILIATE));
  for (const m of Object.values(off.linkprice.merchants)) m.enabled = false;
  assert.equal(anyAffiliateOn(off), false);
  const links = buildLinks(city, { checkIn: '2026-12-20', nights: 3, people: 2, rooms: 1 }, off);
  assert.equal(links.filter((l) => l.affiliate).length, 0);
  assert.ok(links.every((l) => !l.url.includes('linkprice')));
  assert.ok(links.every((l) => relFor(l) === 'nofollow noopener'));
});

t('T29b 매체코드가 비면 켜 둔 머천트도 붙지 않는다', () => {
  const noId = JSON.parse(JSON.stringify(AFFILIATE));
  noId.linkprice.affiliateId = '';
  assert.equal(anyAffiliateOn(noId), false);
  assert.equal(linkprice('https://x.test/a', 'agoda', noId), 'https://x.test/a');
});

t('T30 머천트 코드가 없으면 원본 링크 그대로', () => {
  assert.equal(linkprice('https://x.test/a', 'nosuch', AFFILIATE), 'https://x.test/a');
  assert.equal(linkprice('https://x.test/a', 'yanolja', AFFILIATE), 'https://x.test/a'); // 미사용 = 꺼짐
});

t('T31 0박(당일치기)도 링크가 만들어진다', () => {
  const links = buildLinks(city, { checkIn: '2026-12-20', nights: 0, people: 1, rooms: 1 });
  const b = links.find((l) => l.name === '부킹닷컴');
  assert.ok(b.url.includes('checkout=2026-12-21')); // 최소 1박으로 검색
});

t('T32 필수값 빠지면 던진다', () => {
  assert.throws(() => buildLinks({}, { checkIn: '2026-12-20', nights: 1 }), /searchText/);
  assert.throws(() => buildLinks(city, { checkIn: '2026-12-20', nights: -1 }), /nights/);
});

t('T33 도시명·검색어가 URL 인코딩된다', () => {
  const links = buildLinks(city, { checkIn: '2026-12-20', nights: 1, people: 1, rooms: 1 });
  const mrt = targetOf(links.find((l) => l.name === '마이리얼트립').url);
  assert.ok(mrt.includes('q=%EB%8F%84%EC%BF%84')); // '도쿄'
  assert.ok(!mrt.includes('도쿄'));
});

console.log(`\n통과 ${pass} · 실패 ${fails.length}`);
if (fails.length) {
  console.error(fails.join('\n'));
  process.exit(1);
}
