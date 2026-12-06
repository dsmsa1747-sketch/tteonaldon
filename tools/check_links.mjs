/* 만들어진 검색 딥링크가 실제로 살아 있는지 확인한다(읽기만 — 예약·로그인·결제 없음).
 *   node tools/check_links.mjs [도시수]
 * 결과를 out/link_check_<날짜>.csv 로 남긴다. 봇 차단(403)도 그대로 적는다 — 통과로 포장하지 않는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildLinks, addDays, ymd } from '../assets/links.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { cities } = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/cities.json'), 'utf8'));
const n = Number(process.argv[2]) || 3;
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const rows = [['도시', '구분', '사이트', 'HTTP', '최종URL길이', 'URL']];
for (const city of cities.slice(0, n)) {
  const links = buildLinks(city, {
    checkIn: addDays(ymd(new Date()), 30),
    nights: 3,
    people: 2,
    rooms: 1,
  });
  for (const l of links) {
    let code = 'ERR';
    let finalLen = 0;
    // 제휴 링크(click.linkprice.com)는 절대 요청하지 않는다 — 무효 클릭이 된다.
    // 감싸기 전 목적지(tu=)만 확인한다.
    const probe = l.affiliate ? decodeURIComponent((/[?&]tu=([^&]+)/.exec(l.url) || [, ''])[1]) : l.url;
    if (!probe) {
      rows.push([city.ko, l.group, l.name, 'SKIP:제휴링크', '0', l.url]);
      console.log(`SKIP     ${city.ko} ${l.group} ${l.name} (제휴 링크 — 클릭하지 않음)`);
      continue;
    }
    try {
      const ctl = AbortSignal.timeout(20000);
      const res = await fetch(probe, { redirect: 'follow', headers: { 'User-Agent': UA }, signal: ctl });
      code = String(res.status);
      finalLen = (res.url || '').length;
    } catch (e) {
      code = 'ERR:' + (e.name || 'fetch');
    }
    console.log(`${code.padEnd(8)} ${city.ko} ${l.group} ${l.name}`);
    rows.push([city.ko, l.group, l.name, code, String(finalLen), l.url]);
  }
}

fs.mkdirSync(path.join(ROOT, 'out'), { recursive: true });
const file = path.join(ROOT, 'out', `link_check_${ymd(new Date()).replace(/-/g, '')}.csv`);
fs.writeFileSync(file, '﻿' + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n'), 'utf8');
const ok = rows.slice(1).filter((r) => r[3] === '200').length;
console.log(`\n200 응답 ${ok} / 전체 ${rows.length - 1} → ${file}`);
