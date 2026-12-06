/* 제휴 설정 — 이 파일 한 곳만 고치면 모든 링크에 반영된다.
 *
 * 규칙
 *  1) id 가 빈 문자열이거나 enabled:false 면 그 제휴처는 "제휴 준비 중"으로 표시되고
 *     링크는 제휴 파라미터 없는 일반 검색 링크로 나간다(rel="nofollow noopener").
 *  2) id 가 채워지고 enabled:true 면 링크에 제휴 파라미터가 붙고 rel="sponsored nofollow"
 *     로 바뀌며, 화면 상단·링크 옆에 제휴 고지 문구가 켜진다.
 *  3) 비밀값(API 키·비밀번호)은 여기에 넣지 않는다. 제휴 ID는 공개값이다.
 *
 * linkprice: 회장님 계정의 링크프라이스 제휴ID(A100705491)와 이미 승인된 머천트 코드.
 *   ※ enabled:false 로 둔 까닭 — 링크프라이스는 매체(사이트) 단위로 승인한다.
 *     이 새 사이트를 매체로 등록·승인받기 전에 기존 ID를 붙이면 약관 위반이 될 수 있다.
 *     대표님이 매체 등록을 마친 뒤 enabled:true 로 바꾸면 전 링크에 한 번에 붙는다.
 */
export const AFFILIATE = {
  linkprice: {
    enabled: false,
    affiliateId: 'A100705491',
    base: 'https://click.linkprice.com/click.php',
    // 머천트 코드: 2026-08-04 승인목록 기준(gs://dscompany-sns-public/orai/aff_malls.js 와 동일)
    merchants: { agoda: 'agoda', hotels: 'hotelskr', myrealtrip: 'myrealtrip', yanolja: 'yanolja' },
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

/* 고지 문구 — 제휴 ID가 하나라도 켜지면 disclosure, 전부 꺼져 있으면 pending 을 쓴다. */
export const DISCLOSURE = {
  disclosure: '이 페이지의 일부 링크는 제휴 링크이며, 예약 시 운영자가 수수료를 받을 수 있습니다. 가격은 예약 사이트에서 결정되며 제휴 여부와 무관합니다.',
  pending: '제휴 준비 중입니다. 지금 이 페이지의 링크에는 제휴 코드가 붙어 있지 않고, 운영자는 수수료를 받지 않습니다.',
};

export function anyAffiliateOn(cfg = AFFILIATE) {
  return Object.values(cfg).some((v) => v && v.enabled === true);
}
