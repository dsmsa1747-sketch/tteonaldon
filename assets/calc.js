/* 여행 경비 계산 — 순수 함수만. DOM·네트워크 없음. 브라우저와 node 양쪽에서 쓴다.
 *
 * 설계 원칙
 *  - 단가(1인 1일 / 1박 1실 등)는 전부 사용자가 넣는다. 이 파일은 평균값을 하나도 갖고 있지 않다.
 *  - 범위(최소~최대)는 지어낸 통계가 아니라 사용자가 고른 "여유 폭"으로만 만든다.
 */

/** 항목 정의 — qty(수량)는 입력값으로만 계산된다. */
export const ITEMS = [
  { key: 'air',       label: '항공',            unit: '1인 왕복',   qty: (i) => i.people },
  { key: 'lodging',   label: '숙박',            unit: '1박 1실',    qty: (i) => i.nights * i.rooms },
  { key: 'food',      label: '식비',            unit: '1인 1일',    qty: (i) => i.people * days(i.nights) },
  { key: 'transit',   label: '현지 교통',       unit: '1인 1일',    qty: (i) => i.people * days(i.nights) },
  { key: 'tickets',   label: '입장료·투어',     unit: '1인 전체',   qty: (i) => i.people },
  { key: 'esim',      label: '통신(eSIM·로밍)', unit: '1인',        qty: (i) => i.people },
  { key: 'insurance', label: '여행자보험',      unit: '1인',        qty: (i) => i.people },
  { key: 'misc',      label: '기타·예비',       unit: '전체 합계',  qty: () => 1 },
];

/** 여행 스타일 = 내가 고른 여유 폭. 통계가 아니라 버퍼 비율이라는 점을 라벨에 적는다. */
export const STYLES = [
  { key: 'tight',  label: '알뜰',  buffer: 0,    note: '입력값 그대로' },
  { key: 'normal', label: '보통',  buffer: 0.1,  note: '입력값 ±10%' },
  { key: 'relax',  label: '여유',  buffer: 0.25, note: '입력값 ±25%' },
];

export function days(nights) {
  return nights + 1;
}

export function defaultRooms(people) {
  return Math.max(1, Math.ceil(people / 2));
}

function intField(v, name, { min, max }) {
  const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(/,/g, '').trim());
  if (!Number.isFinite(n) || !Number.isInteger(n)) throw new RangeError(`${name}: 정수만`);
  if (n < min || n > max) throw new RangeError(`${name}: ${min}~${max} 범위만`);
  return n;
}

/** 빈칸·null·''는 0 으로 보고 missing 에 기록한다(지어내지 않고 "입력 안 함"으로 알린다). */
function money(v, name, missing, key) {
  const raw = String(v ?? '').replace(/,/g, '').trim();
  if (raw === '') {
    missing.push(key);
    return 0;
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new RangeError(`${name}: 숫자만`);
  if (n < 0) throw new RangeError(`${name}: 0 이상만`);
  if (n > 1e11) throw new RangeError(`${name}: 너무 큰 값`);
  return Math.round(n);
}

export function bufferOf(styleKey) {
  const s = STYLES.find((x) => x.key === styleKey);
  if (!s) throw new RangeError(`style: ${STYLES.map((x) => x.key).join('|')} 중 하나`);
  return s.buffer;
}

/**
 * @param {{people:number|string, nights:number|string, rooms?:number|string,
 *          style?:string, costs?:Record<string,number|string>}} input
 */
export function estimate(input = {}) {
  const people = intField(input.people ?? 1, '인원', { min: 1, max: 20 });
  const nights = intField(input.nights ?? 1, '박수', { min: 0, max: 60 });
  const rooms =
    input.rooms === undefined || input.rooms === null || input.rooms === ''
      ? defaultRooms(people)
      : intField(input.rooms, '객실수', { min: 1, max: 20 });
  const buffer = bufferOf(input.style ?? 'normal');

  const missing = [];
  const ctx = { people, nights, rooms };
  const rows = ITEMS.map((it) => {
    const unitCost = money(input.costs?.[it.key], it.label, missing, it.key);
    const qty = it.qty(ctx);
    return { key: it.key, label: it.label, unit: it.unit, unitCost, qty, subtotal: unitCost * qty };
  });

  const total = rows.reduce((s, r) => s + r.subtotal, 0);
  return {
    people,
    nights,
    days: days(nights),
    rooms,
    buffer,
    rows,
    missing,
    total,
    low: Math.round(total * (1 - buffer)),
    high: Math.round(total * (1 + buffer)),
    perPerson: Math.round(total / people),
  };
}

/** 현지 통화 → 원. rate = 1원당 현지통화(open.er-api.com base=KRW 형식). */
export function toKrw(amountLocal, ratePerKrw) {
  const a = Number(amountLocal);
  const r = Number(ratePerKrw);
  if (!Number.isFinite(a) || !Number.isFinite(r) || r <= 0) return null;
  return Math.round(a / r);
}

export function won(n) {
  if (n === null || n === undefined || !Number.isFinite(Number(n))) return '-';
  return Number(n).toLocaleString('ko-KR') + '원';
}
