/* 도시 페이지의 예약 검색 버튼 — 날짜를 빌드 시점에 박아 두면 금방 낡으니, 볼 때마다 만든다.
 * (기본 출발일 = 오늘+30일. 정확한 날짜는 계산기에서 고른다.) */
import { buildLinks, relFor, addDays, ymd } from './links.js';
import { AFFILIATE, DISCLOSURE, anyAffiliateOn } from '../config.js';

const box = document.getElementById('links');
if (box) {
  const city = {
    ko: box.dataset.ko,
    searchText: box.dataset.search,
    airport: box.dataset.airport,
  };
  const nights = Number(box.dataset.nights) || 3;
  const links = buildLinks(city, { checkIn: addDays(ymd(new Date()), 30), nights, people: 2, rooms: 1 });
  const groups = [...new Set(links.map((l) => l.group))];
  box.innerHTML =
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
