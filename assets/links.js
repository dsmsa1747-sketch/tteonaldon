/* 예약 사이트 "일반 검색" 딥링크 생성 — 순수 문자열 조립. 네트워크 없음.
 * 제휴 ID가 꺼져 있으면 제휴 파라미터 없는 맨 링크를 돌려주고, rel 도 sponsored 가 아니다.
 */
import { AFFILIATE } from '../config.js';

const pad = (n) => String(n).padStart(2, '0');

/** Date | 'YYYY-MM-DD' → 'YYYY-MM-DD' */
export function ymd(d) {
  if (typeof d === 'string') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new RangeError('날짜: YYYY-MM-DD 형식');
    return d;
  }
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) throw new RangeError('날짜: Date 또는 YYYY-MM-DD');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDays(dateStr, n) {
  const [y, m, d] = ymd(dateStr).split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** 링크프라이스 딥링크. 그 머천트가 꺼져 있으면 원본 URL 그대로. */
export function linkprice(targetUrl, merchantKey, cfg = AFFILIATE) {
  const lp = cfg.linkprice;
  const m = lp?.merchants?.[merchantKey];
  if (!m?.enabled || !m.code || !lp.affiliateId) return targetUrl;
  // ponytail: l·l_cd1·l_cd2 는 오라이몰 발급 링크에서 역산한 값이라 이 매체에서도 같은지 미확인.
  // 링크프라이스 「링크생성」 화면의 실제 발급 형식을 확인하면 이 한 줄만 고치면 된다.
  const q = `m=${encodeURIComponent(m.code)}&a=${encodeURIComponent(lp.affiliateId)}&l=9999&l_cd1=3&l_cd2=0&tu=${encodeURIComponent(targetUrl)}`;
  return `${lp.base}?${q}`;
}

/** 익스피디아 딥링크. tpid 가 비어 있으면(=Creator Hub 링크 빌더에서 아직 안 만듦) 원본 그대로. */
export function expedia(targetUrl, cfg = AFFILIATE) {
  const e = cfg.expedia;
  if (!e?.enabled || !e.tpid) return targetUrl;
  const sep = targetUrl.includes('?') ? '&' : '?';
  const ref = e.clickref ? `&clickref=${encodeURIComponent(e.clickref)}` : '';
  return `${targetUrl}${sep}tpid=${encodeURIComponent(e.tpid)}${ref}`;
}

/**
 * @param {{searchText:string, ko:string, airport:string}} city
 * @param {{checkIn:string, nights:number, people:number, rooms:number}} trip
 * @returns {{group:string, name:string, url:string, affiliate:boolean, note?:string}[]}
 */
export function buildLinks(city, trip, cfg = AFFILIATE) {
  if (!city?.searchText) throw new RangeError('city.searchText 필요');
  const checkIn = ymd(trip.checkIn);
  const nights = Number(trip.nights);
  if (!Number.isInteger(nights) || nights < 0) throw new RangeError('nights: 0 이상 정수');
  const people = Math.max(1, Number(trip.people) || 1);
  const rooms = Math.max(1, Number(trip.rooms) || 1);
  const checkOut = addDays(checkIn, Math.max(nights, 1));
  const q = encodeURIComponent;

  const out = [];
  const push = (group, name, url, merchantKey, note) => {
    const wrapped = merchantKey ? linkprice(url, merchantKey, cfg) : url;
    const affiliate = wrapped !== url;
    // 꺼진 머천트는 일반 링크로 남기고, 설정에 적어 둔 안내 문구를 그대로 쓴다.
    const off = !affiliate && merchantKey ? cfg.linkprice?.merchants?.[merchantKey]?.note : undefined;
    out.push({ group, name, url: wrapped, affiliate, note: note ?? off });
  };

  // 항공권 — 제휴 없음(스카이스캐너는 Impact 경유 승인 필요). 구글 항공편은 제휴 프로그램이 없다.
  push(
    '항공권',
    '구글 항공편',
    `https://www.google.com/travel/flights?hl=ko&curr=KRW&q=${q(
      `Flights to ${city.searchText} from Seoul on ${checkIn} through ${checkOut}`,
    )}`,
    null,
  );
  push('항공권', '스카이스캐너', `https://www.skyscanner.co.kr/transport/flights/sela/${q(city.airport.toLowerCase())}/?adults=${people}&preferdirects=false`, null, 'Impact 승인 후 제휴 적용');

  // 숙소
  push(
    '숙소',
    '아고다',
    `https://www.agoda.com/ko-kr/search?textToSearch=${q(city.searchText)}&checkIn=${checkIn}&los=${Math.max(nights, 1)}&adults=${people}&rooms=${rooms}`,
    'agoda',
  );
  push(
    '숙소',
    '호텔스닷컴',
    `https://kr.hotels.com/Hotel-Search?destination=${q(city.searchText)}&startDate=${checkIn}&endDate=${checkOut}&adults=${people}&rooms=${rooms}`,
    'hotels',
  );
  push(
    '숙소',
    '부킹닷컴',
    `https://www.booking.com/searchresults.ko.html?ss=${q(city.searchText)}&checkin=${checkIn}&checkout=${checkOut}&group_adults=${people}&no_rooms=${rooms}`,
    null,
    'CJ 네트워크 승인 후 제휴 적용',
  );

  // 익스피디아 — Travel Creator Program 가입은 했지만 Creator Hub 링크 빌더에서 만든 링크가
  // 아직 없다. tpid 가 비어 있는 동안에는 제휴 파라미터 없는 일반 검색 링크로 나간다.
  const expBase = `https://www.expedia.co.kr/Hotel-Search?destination=${q(city.searchText)}&startDate=${checkIn}&endDate=${checkOut}&adults=${people}&rooms=${rooms}`;
  const expUrl = expedia(expBase, cfg);
  out.push({
    group: '숙소', name: '익스피디아', url: expUrl, affiliate: expUrl !== expBase,
    note: expUrl !== expBase ? undefined : '링크 빌더에서 만든 링크가 들어오면 켠다',
  });

  // 투어·입장권
  push('투어·입장권', '마이리얼트립', `https://www.myrealtrip.com/search?q=${q(city.ko)}`, 'myrealtrip');
  push('투어·입장권', '클룩', `https://www.klook.com/ko/search/?query=${q(city.ko)}`, null, '제휴 가입 후 적용');

  // 통신
  push('통신(eSIM)', '클룩 eSIM 검색', `https://www.klook.com/ko/search/?query=${q(city.ko + ' eSIM')}`, null, '제휴 가입 후 적용');

  return out;
}

/** 링크에 붙일 rel 값 — 제휴 링크만 sponsored. */
export function relFor(link) {
  return link.affiliate ? 'sponsored nofollow noopener' : 'nofollow noopener';
}
