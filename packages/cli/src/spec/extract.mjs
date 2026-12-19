export function extractSpec(source, file, sectionId) {
  const html = source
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

  const ids = [...html.matchAll(/\sid=["']([^"']+)["']/g)].map((m) => m[1]);
  const byNumber = (prefix) =>
    ids.filter((id) => new RegExp(`^${prefix}\\d+$`).test(id)).sort((a, b) => a.slice(prefix.length) - b.slice(prefix.length));
  const reqIds = byNumber('R');
  const acIds = byNumber('AC');
  const sectionMatches = [
    ...html.matchAll(/<h2\b[^>]*\sid=["']([^"']+)["'][^>]*>([\s\S]*?)<\/h2>|<details\b[^>]*\sid=["']([^"']+)["'][^>]*>\s*<summary\b[^>]*>([\s\S]*?)<\/summary>/gi),
  ];
  const sectionIds = sectionMatches.map((m) => m[1] ?? m[3]);
  // 正常结构下，一个片段里不会出现这些编号或章节的 id，出现即说明截取越界
  const guardIds = new Set([...reqIds, ...acIds, ...sectionIds]);

  // 截取 id 对应的元素。h2 取到下一个 h2、</main> 或 <footer> 之前；其他元素按同名标签配对。
  // 结果不可信时返回 error，不返回可能截错的文本。
  function extract(id) {
    if (!ids.includes(id)) return { error: '找不到该 id' };
    const escaped = id.replace(/[.*+?^${()|[\]\\]/g, '\\$&');
    const start = new RegExp(`<([a-zA-Z][\\w-]*)\\b[^>]*\\sid=["']${escaped}["'][^>]*>`).exec(html);
    if (!start) return { error: '找不到该 id' };
    const tag = start[1].toLowerCase();
    const bodyStart = start.index + start[0].length;
    let fragment;
    if (tag === 'h2') {
      const end = html.slice(bodyStart).search(/<h2\b|<\/main>|<footer\b/i);
      fragment = html.slice(start.index, end < 0 ? html.length : bodyStart + end);
    } else if (VOID.has(tag)) {
      fragment = start[0];
    } else {
      const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
      re.lastIndex = bodyStart;
      let depth = 1;
      for (let m; (m = re.exec(html)); ) {
        depth += m[1] ? -1 : 1;
        if (depth === 0) {
          fragment = html.slice(start.index, m.index + m[0].length);
          break;
        }
      }
      if (!fragment) return { error: `找不到 </${tag}> 结束标签` };
      const inner = [...fragment.slice(start[0].length).matchAll(/\sid=["']([^"']+)["']/g)]
        .map((m) => m[1])
        .filter((other) => guardIds.has(other));
      if (inner.length) return { error: `截取范围越界，包含了 ${inner.join('、')}` };
    }
    const text = toText(fragment);
    if (!text) return { error: '内容为空' };
    return { fragment, text };
  }

  if (sectionId) {
    const { text, error } = extract(sectionId);
    if (error) throw Error('id='+sectionId+'：'+error);
    return {text,data:{sectionId,text,problems:[]}};
  }

  const title = toText(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1] ?? '');
  const metaBlock = /<([\w-]+)\b[^>]*\sclass=["'][^"']*\bmeta\b[^"']*["'][^>]*>([\s\S]*?)<\/\1>/i.exec(html);
  const meta = toText(metaBlock?.[2] ?? '');
  const problems = [];
  if (!/<html\b[^>]*\slang\s*=\s*(["'])(zh-CN|en)\1/i.test(html)) problems.push('缺少有效的文档语言');
  const metaRevision = /\bdata-revision=["']([1-9]\d*)["']/i.exec(metaBlock?.[0] ?? '')?.[1];
  const metaStatus = /\bdata-status=["'](draft|confirmed)["']/i.exec(metaBlock?.[0] ?? '')?.[1];
  const metaDate = /<time\b[^>]*\bdatetime=["'](\d{4}-\d{2}-\d{2})["']/i.exec(metaBlock?.[2] ?? '')?.[1];
  if (!title || !meta || !metaRevision || !metaStatus || !metaDate) problems.push('缺少完整的规格元信息（data-status、data-revision、time[datetime]）');
  if (!/<\/body\s*>\s*(?:<\/html\s*>)?\s*$/i.test(html)) problems.push('缺少 body 结束标签');
  const requirements = [], acceptance = [];
  if (!reqIds.length || !acIds.length) problems.push('缺少需求或验收项');
  const UNRELIABLE = '（截取异常，见文末检查）';

  const out = [`# ${title || file}`, meta && `> ${meta}`, '', '## 需求', ''];
  const acceptanceLinks = new Map();
  for (const id of reqIds) {
    const { fragment, text, error } = extract(id);
    if (error) problems.push(`${id}：${error}。请直接阅读规格原文。`);
    const links = [...(fragment ?? '').matchAll(/\shref=["']#(AC\d+)["']/g)].map(m => m[1]);
    acceptanceLinks.set(id, new Set(links));
    requirements.push({id,text,error});
    out.push(`### ${id}`, error ? UNRELIABLE : text, '');
  }

  out.push('## 验收项', '');
  const referenced = new Set();
  const acWithoutReq = [];
  for (const id of acIds) {
    const { fragment, text, error } = extract(id);
    if (error) {
      problems.push(`${id}：${error}。请直接阅读规格原文。`);
      out.push(`- ${id} ${UNRELIABLE}`);
      continue;
    }
    const refs = [...fragment.matchAll(/\shref=["']#(R\d+)["']/g)].map((m) => m[1]);
    acceptance.push({id,text,refs});
    refs.forEach((r) => referenced.add(r));
    if (refs.length === 0) acWithoutReq.push(id);
    out.push(`- ${text.replace(/\n/g, ' ')}`);
  }

  for (const {id, refs} of acceptance) {
    for (const [requirement, links] of acceptanceLinks) {
      if (links.has(id) !== refs.includes(requirement)) problems.push(requirement+' 与 '+id+' 的双向链接不一致');
    }
  }
  const idSet = new Set(ids);
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dup.length) problems.push(`重复的 id：${[...new Set(dup)].join('、')}`);
  const broken = [...new Set([...html.matchAll(/\shref=["']#([^"']+)["']/g)].map((m) => m[1]))].filter((h) => !idSet.has(h));
  if (broken.length) problems.push(`断开的链接：${broken.join('、')}`);
  const uncovered = reqIds.filter((r) => !referenced.has(r));
  if (uncovered.length) problems.push(`没有验收项的需求：${uncovered.join('、')}`);
  if (acWithoutReq.length) problems.push(`没有链接需求的验收项：${acWithoutReq.join('、')}`);

  const sections = sectionMatches.map((m) => `${m[1] ?? m[3]}（${toText(m[2] ?? m[4])}）`);
  out.push('', '## 其他章节', '', sections.length ? `可用 --section 读取：${sections.join('、')}` : '无带 id 的章节', '');
  out.push('## 检查', '', `需求 ${reqIds.length} 条，验收项 ${acIds.length} 条。`, ...(problems.length ? problems : ['编号、链接与截取范围无问题。']));
  return {
    text: out.join('\n'),
    summary: out.slice(out.indexOf('## 检查')).join('\n'),
    data: {title,meta,status:metaStatus,revision:metaRevision,date:metaDate,requirements,acceptance,sections,problems}
  };
}
