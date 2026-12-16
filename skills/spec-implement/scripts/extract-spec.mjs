#!/usr/bin/env node
// 从 HTML 需求规格中提取页头、需求（R）和验收项（AC），并检查编号与链接。
// 用法：node extract-spec.mjs <spec.html> [--section <id>]
import { readFileSync } from 'node:fs';

const [file, flag, sectionId] = process.argv.slice(2);
if (!file || (flag && (flag !== '--section' || !sectionId))) {
  console.error('用法：node extract-spec.mjs <spec.html> [--section <id>]');
  process.exit(2);
}

const html = readFileSync(file, 'utf8')
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '');

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decode(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => {
    if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

function toText(fragment) {
  return decode(
    fragment
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|li|tr|h[1-6]|div|section|article|summary|figcaption)>/gi, '\n')
      .replace(/<(td|th)\b[^>]*>/gi, ' | ')
      .replace(/<[^>]+>/g, ''),
  )
    .split('\n')
    .map((line) => line.replace(/[ \t\u3000]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

// 返回 id 对应元素的完整 HTML（含起止标签），找不到时返回 null
function elementById(id) {
  const start = new RegExp(`<([a-zA-Z][\\w-]*)\\b[^>]*\\bid=["']${id}["'][^>]*>`).exec(html);
  if (!start) return null;
  const tag = start[1].toLowerCase();
  if (VOID.has(tag)) return start[0];
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
  re.lastIndex = start.index + start[0].length;
  let depth = 1;
  for (let m; (m = re.exec(html)); ) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return html.slice(start.index, m.index + m[0].length);
  }
  return html.slice(start.index);
}

const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map((m) => m[1]);

if (sectionId) {
  const el = elementById(sectionId);
  if (!el) {
    console.error(`找不到 id="${sectionId}"`);
    process.exit(1);
  }
  console.log(toText(el));
  process.exit(0);
}

const byNumber = (prefix) =>
  ids.filter((id) => new RegExp(`^${prefix}\\d+$`).test(id)).sort((a, b) => a.slice(prefix.length) - b.slice(prefix.length));
const reqIds = byNumber('R');
const acIds = byNumber('AC');

const title = toText(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1] ?? '');
const meta = toText(/<[^>]+class=["'][^"']*\bmeta\b[^"']*["'][^>]*>([\s\S]*?)<\//i.exec(html)?.[1] ?? '');

const out = [`# ${title || file}`, meta && `> ${meta}`, '', '## 需求', ''];
for (const id of reqIds) out.push(`### ${id}`, toText(elementById(id)), '');

out.push('## 验收项', '');
const referenced = new Set();
const acWithoutReq = [];
for (const id of acIds) {
  const el = elementById(id);
  const refs = [...el.matchAll(/href=["']#(R\d+)["']/g)].map((m) => m[1]);
  refs.forEach((r) => referenced.add(r));
  if (refs.length === 0) acWithoutReq.push(id);
  out.push(`- ${toText(el).replace(/\n/g, ' ')}`);
}

const idSet = new Set(ids);
const problems = [];
const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
if (dup.length) problems.push(`重复的 id：${[...new Set(dup)].join('、')}`);
const broken = [...new Set([...html.matchAll(/href=["']#([^"']+)["']/g)].map((m) => m[1]))].filter((h) => !idSet.has(h));
if (broken.length) problems.push(`断开的链接：${broken.join('、')}`);
const uncovered = reqIds.filter((r) => !referenced.has(r));
if (uncovered.length) problems.push(`没有验收项的需求：${uncovered.join('、')}`);
if (acWithoutReq.length) problems.push(`没有链接需求的验收项：${acWithoutReq.join('、')}`);

const sections = [
  ...html.matchAll(/<h2\b[^>]*\bid=["']([^"']+)["'][^>]*>([\s\S]*?)<\/h2>|<details\b[^>]*\bid=["']([^"']+)["'][^>]*>\s*<summary\b[^>]*>([\s\S]*?)<\/summary>/gi),
].map((m) => `${m[1] ?? m[3]}（${toText(m[2] ?? m[4])}）`);
out.push('', '## 其他章节', '', sections.length ? `可用 --section 读取：${sections.join('、')}` : '无带 id 的二级标题', '');
out.push('## 检查', '', `需求 ${reqIds.length} 条，验收项 ${acIds.length} 条。`, ...(problems.length ? problems : ['编号与链接无问题。']));

console.log(out.filter((line) => line !== undefined && line !== false).join('\n'));
process.exit(problems.length ? 1 : 0);
