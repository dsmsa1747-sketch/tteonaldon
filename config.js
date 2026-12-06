/* 제휴 설정 — 이 파일 한 곳만 고치면 모든 링크에 반영된다.
 *
 * 규칙
 *  1) 머천트의 enabled:false 거나 affiliateId 가 비어 있으면 그 링크는 제휴 파라미터 없는
 *     일반 검색 링크로 나가고(rel="nofollow noopener"), 버튼에 「제휴」 표시가 붙지 않는다.
 *  2) enabled:true 면 링크에 제휴 파라미터가 붙고 rel="sponsored nofollow noopener" 로 바뀌며,
 *     「제휴」 표시가 붙는다. 하나라도 켜져 있으면 페이지 고지 문구가 정식 문구로 바뀐다.
 *  3) 비밀값(API 키·비밀번호)은 여기에 넣지 않는다. 제휴 ID는 공개값이다.
 *
 * linkprice: 떠날돈 전용 매체(사이트) 코드 A100711227.
 *   2026-12-06 링크프라이스 「사이트 추가」로 이 사이트를 등록해 받은 코드다.
 *   ※ A100705491(오라이몰)은 다른 매체 코드이므로 이 사이트에 쓰지 않는다.
 *   머천트 승인 상태(2026-12-06 화면 실측, 이 사이트 코드 기준):
 *     agoda      = 자동 승인  → enabled:true
 *     myrealtrip = 자동 승인  → enabled:true
 *     hotelskr   = 수동 승인(신청 전) → enabled:false. 승인 전에 켜면 약관 위반이다.
 *     yanolja    = 미사용(이 사이트에 야놀자 버튼이 없다)
 */
export const AFFILIATE = {
  linkprice: {
    affiliateId: 'A100711227',
    base: 'https://click.linkprice.com/click.php',
    merchants: {
      agoda:      { code: 'agoda',      enabled: true  },
      hotels:     { code: 'hotelskr',   enabled: false, note: '제휴 준비 중(수동 승인 대기)' },
      myrealtrip: { code: 'myrealtrip', enabled: true  },
      yanolja:    { code: 'yanolja',    enabled: false, note: '미사용' },
    },
  },
  // 아래 5곳은 전부 미가입. 각 줄 근거 = 2026-12-06 공식문서 실측(보고서 C·E절).
  // tripcom: 공식 제휴계약서 3.1.1 "a unique Alliance ID and SID to track the orders"
  //   → 파라미터 2개(allianceid·sid). 계약은 "only become effective after the applicable
  //   Company has verified the Service Provider's details" = 심사 있음. 브랜드 키워드 입찰 금지.
  tripcom:    { enabled: false, allianceid: '', sid: '' },
  klook:      { enabled: false, aid: '' },            // 가입 페이지가 JS 전용 → 조건·파라미터 미확인
  // skyscanner: Impact.com 경유. 공식 승인기준에 "traffic volume is higher than 5,000
  //   unique visitors per month" → 배포·유입 전 신청은 거절된다. 그래서 후순위.
  skyscanner: { enabled: false, impactId: '' },
  booking:    { enabled: false, aid: '' },            // 공식: "complete your registration with CJ"
  // expedia: Travel Creator Program = "individuals and businesses" · "Anyone can apply!
  //   We review all applications within minutes" · 무료 · Hotels.com·Vrbo 포함 = 장벽 최저.
  expedia:    { enabled: false, tpid: '', clickref: '' },
};

/* 고지 문구 — 제휴가 하나라도 켜져 있으면 disclosure, 전부 꺼져 있으면 pending 을 쓴다. */
export const DISCLOSURE = {
  disclosure: '이 페이지의 일부 링크는 제휴 링크이며, 예약 시 운영자가 수수료를 받을 수 있습니다. 가격은 예약 사이트에서 결정되며 제휴 여부와 무관합니다.',
  pending: '제휴 준비 중입니다. 지금 이 페이지의 링크에는 제휴 코드가 붙어 있지 않고, 운영자는 수수료를 받지 않습니다.',
};

/** 링크프라이스에서 실제로 켜진 머천트가 있나 (affiliateId 가 있어야 켜진 것으로 본다). */
function linkpriceOn(lp) {
  if (!lp?.affiliateId) return false;
  return Object.values(lp.merchants || {}).some((m) => m?.enabled === true && m.code);
}

export function anyAffiliateOn(cfg = AFFILIATE) {
  if (linkpriceOn(cfg.linkprice)) return true;
  return Object.entries(cfg).some(([k, v]) => k !== 'linkprice' && v && v.enabled === true);
}
