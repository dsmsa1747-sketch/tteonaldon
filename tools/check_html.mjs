/* 정적 점검 — 배포 전 게이트. 네트워크를 쓰지 않는다.
 *   node tools/check_html.mjs
 * 보는 것: ①내부 링크·자원 경로 실존 ②중복 id ③죽은 앵커(#...) ④배포 도메인 자리값 잔여.
 * 중복 id 를 보는 까닭 — 제목과 렌더 대상에 같은 id 를 주면 querySelector 가 제목을 집어
 * 버튼이 제목 안에 그려진다(2026-12-06 index.html 에서 실제로 났던 일).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKIP_DIRS = new Set(['out', 'node_modules', '.git', 'test', 'tools', 'data', 'assets']);
const PLACEHOLDER = 'example.invalid';

function pages() {
  const list = [];
  for (const e of fs.readdirSync(ROOT, { withFileTypes: true })) {
    if (e.isFile() && e.name.endsWith('.html')) list.push(e.name);
    else if (e.isDirectory() && !SKIP_DIRS.has(e.name)) {
      const p = path.join(e.name, 'index.html');
      if (fs.existsSync(path.join(ROOT, p))) list.push(p);
    }
  }
  return list.sort();
}

const files = pages();
let links = 0;
const fail = [];

for (const f of files) {
  const raw = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const html = raw.replace(/<!--[\s\S]*?-->/g, '');
  const dir = path.dirname(f);

  // ① 내부 링크·자원 경로
  for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const u = m[1];
    if (/^(https?:|mailto:|tel:|#|data:)/.test(u)) continue;
    links++;
    let t = path.join(ROOT, dir, u.split('#')[0].split('?')[0]);
    if (t.endsWith(path.sep) || !path.extname(t)) t = path.join(t, 'index.html');
    if (!fs.existsSync(t)) fail.push(`끊긴 링크 ${f} -> ${u}`);
  }
  for (const m of html.matchAll(/from '([^']+)'/g)) {
    if (!m[1].startsWith('.')) continue;
    links++;
    if (!fs.existsSync(path.join(ROOT, dir, m[1]))) fail.push(`끊긴 import ${f} -> ${m[1]}`);
  }

  // ② 중복 id
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const dup = [...new Set(ids.filter((v, i) => ids.indexOf(v) !== i))];
  if (dup.length) fail.push(`중복 id ${f}: ${dup.join(', ')}`);

  // ③ 죽은 앵커
  for (const m of html.matchAll(/href="#([^"]+)"/g)) {
    if (m[1] && !ids.includes(m[1])) fail.push(`죽은 앵커 ${f} -> #${m[1]}`);
  }

  // ④ 배포 도메인 자리값
  if (raw.includes(PLACEHOLDER)) fail.push(`자리값 도메인 남음 ${f}`);
}

for (const extra of ['sitemap.xml', 'robots.txt']) {
  const p = path.join(ROOT, extra);
  if (fs.existsSync(p) && fs.readFileSync(p, 'utf8').includes(PLACEHOLDER)) {
    fail.push(`자리값 도메인 남음 ${extra}`);
  }
}

console.log(`페이지 ${files.length} · 내부 링크 ${links} · 문제 ${fail.length}`);
for (const f of fail) console.log('  ✗ ' + f);
process.exit(fail.length ? 1 : 0);
