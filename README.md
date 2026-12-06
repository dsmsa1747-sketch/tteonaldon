# 떠날돈 — 여행 경비 계산기

도시·인원·박수·출발일을 넣으면 항공·숙박·식비·현지교통·입장료·통신(eSIM)·여행자보험·기타를
항목별로 계산해 합계와 1인당 금액을 보여 주는 정적 웹앱입니다.

공개 주소: https://dsmsa1747-sketch.github.io/tteonaldon/

## 원칙

- **평균 경비를 지어내지 않습니다.** 출처를 댈 수 없는 금액은 화면에 쓰지 않고 입력 칸으로 둡니다.
  계산은 전부 이용자가 넣은 금액으로만 합니다.
- **개인정보를 수집하지 않습니다.** 입력 금액·메모·체크 표시는 브라우저 localStorage 에만 저장되고
  서버로 전송되지 않습니다. 회원가입·로그인·추적 스크립트가 없습니다.
- **예약을 중개하지 않습니다.** 가격·결제·취소·환불은 각 예약 사이트의 조건을 따릅니다.
- **제휴는 현재 전부 꺼져 있습니다.** 링크에 제휴 코드가 붙어 있지 않고 운영자는 수수료를 받지
  않습니다(`config.js` 의 모든 `enabled: false`). 제휴가 켜지면 링크에 「제휴」 표시와
  `rel="sponsored nofollow"` 가 붙고 고지 문구가 바뀝니다.

## 구성

| 경로 | 하는 일 |
|---|---|
| `index.html` · `assets/app.js` | 계산기 화면 |
| `assets/calc.js` | 수량·소계·합계 계산 (순수 함수) |
| `assets/links.js` | 예약 검색 링크 생성 (제휴 파라미터 포함 여부 결정) |
| `config.js` | 제휴 설정 한 곳. 비밀값은 넣지 않습니다 |
| `data/cities.json` | 도시 20개 (공항코드·통화) |
| `<도시>-3n4d-budget/` | 도시별 정적 페이지 (`tools/build_pages.mjs` 가 생성) |

## 점검

```
node test/test_calc.mjs        # 계산·링크 단위 시험 33개
node tools/check_html.mjs      # 내부 링크·중복 id·죽은 앵커·도메인 자리값
node tools/build_pages.mjs     # 도시 페이지·about·sitemap.xml·robots.txt 재생성
```

도메인이 바뀌면 `SITE_URL=https://새주소 node tools/build_pages.mjs` 로 다시 생성하고
`index.html` 의 `canonical`·`og:url` 을 같이 고칩니다.
