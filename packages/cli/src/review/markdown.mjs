import {Marked} from 'marked';
import {loadDemoContent,parseDemoHeader,validateDemos} from '../shared/demo.mjs';

const escapeHtml = value => value.replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));

const md = new Marked({renderer: {
  html() { throw Error('Raw HTML is not allowed in review prose'); },
  image() { throw Error('Use an esk-demo block for embedded visuals or images'); },
  link(token) {
    if (!/^(?:#[A-Za-z][\w-]*$|https?:\/\/|mailto:)/i.test(token.href)) throw Error('Unsafe link in review');
    return `<a href="${escapeHtml(token.href)}">${this.parser.parseInline(token.tokens)}</a>`;
  },
}});

const inlineHtml = text => md.parseInline(text.trim());
const blockHtml = text => md.parse(text.trim());
const clean = text => text.trim();
const normalizeLabel = label => label.replace(/\s+/g, ' ').trim().toLowerCase();

const sectionAliases = {
  findings: ['审查发现', 'findings'],
  unknowns: ['待澄清事项', 'open questions', 'unknowns'],
  changes: ['行为变化', 'behavior changes', 'changes'],
  evidence: ['验证结果', 'verification', 'checks'],
  limitations: ['限制', 'limitations'],
  tour: ['代码导读', 'code tour'],
  rechecks: ['复审', 'recheck', 'rechecks'],
  demos: ['交互式演示', 'interactive demos', 'demos'],
  history: ['审查历史', 'review history'],
};
const sectionKeys = new Map(Object.entries(sectionAliases).flatMap(([key, names]) => names.map(name => [normalizeLabel(name), key])));

function aliases(entries) {
  return new Map(entries.flatMap(([key, names]) => names.map(name => [normalizeLabel(name), key])));
}

const preambleFields = aliases([
  ['verdict', ['审查结论', '结论', 'verdict']],
  ['reason', ['主要原因', '原因', 'main reason', 'reason']],
  ['scope', ['审查范围', '范围', 'scope']],
]);
const findingFields = aliases([
  ['severity', ['严重程度', '级别', 'severity']],
  ['blocking', ['阻塞', '是否阻塞', 'blocking']],
  ['location', ['位置', '代码位置', 'location']],
  ['trigger', ['触发条件', 'trigger']],
  ['impact', ['影响', '后果', 'impact', 'consequence']],
  ['blockingReason', ['阻塞理由', 'blocking rationale', 'blocking reason']],
  ['evidence', ['证据', 'evidence']],
  ['counterevidence', ['反证与限制', '反证', 'counterevidence']],
  ['recommendation', ['建议方向', '建议修复方向', 'recommended direction', 'recommendation']],
]);
const changeFields = aliases([
  ['before', ['变更前', 'before']],
  ['after', ['变更后', 'after']],
  ['risk', ['风险', 'risk']],
]);
const evidenceFields = aliases([
  ['status', ['状态', 'status']],
  ['type', ['类型', 'type']],
  ['required', ['必需', 'required']],
  ['details', ['详情', 'details']],
  ['output', ['输出', 'output']],
]);
const tourFields = aliases([
  ['location', ['位置', 'location']],
  ['explanation', ['说明', '解释', 'explanation']],
]);
const recheckFields = aliases([
  ['status', ['状态', 'status']],
  ['evidence', ['证据', 'evidence']],
]);

function parseFrontmatter(raw) {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n');
  if (lines[0] !== '---') throw Error('Review Markdown must start with front matter');
  const end = lines.indexOf('---', 1);
  if (end < 0) throw Error('Unclosed review front matter');
  const meta = {};
  for (const line of lines.slice(1, end)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const match = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
    if (!match) throw Error('Invalid front matter line: ' + line);
    let value = match[2].trim();
    if (value.startsWith('"')) {
      try { value = JSON.parse(value); } catch { throw Error('Invalid quoted front matter value: ' + match[1]); }
    }
    if (Object.hasOwn(meta, match[1])) throw Error('Duplicate front matter field: ' + match[1]);
    meta[match[1]] = value;
  }
  return {meta, lines: lines.slice(end + 1)};
}

function boolValue(value, field) {
  const normalized = clean(value).toLowerCase();
  if (['true', 'yes', '是'].includes(normalized)) return true;
  if (['false', 'no', '否'].includes(normalized)) return false;
  throw Error('Invalid boolean for ' + field + ': ' + value);
}

function fieldLines(lines, fieldMap, where) {
  const fields = {};
  let current;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const match = /^(?:[-*]\s+)?\*\*([^*]+?)[：:]\*\*\s*(.*)$/.exec(line);
    if (match) {
      const key = fieldMap.get(normalizeLabel(match[1]));
      if (!key) throw Error(`Unknown field "${match[1]}" in ${where}`);
      if (Object.hasOwn(fields, key)) throw Error(`Duplicate field "${match[1]}" in ${where}`);
      fields[key] = match[2];
      current = key;
      continue;
    }
    if (!current) throw Error(`Expected a labeled field in ${where}: ${line}`);
    fields[current] += '\n' + raw;
  }
  return Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, clean(value)]));
}

function requireFields(fields, names, where) {
  for (const name of names) if (!fields[name]) throw Error(`Missing ${name} in ${where}`);
}

function splitSections(lines) {
  const preamble = [];
  const sections = [];
  let current = {title: null, lines: preamble};
  let fence;
  for (const line of lines) {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = undefined;
      current.lines.push(line);
      continue;
    }
    if (marker) {
      fence = marker[1];
      current.lines.push(line);
      continue;
    }
    const heading = /^##\s+(.+?)\s*$/.exec(line);
    if (heading) {
      if (fence) throw Error('Unclosed fenced block before section ' + heading[1]);
      current = {title: heading[1], lines: []};
      sections.push(current);
    } else current.lines.push(line);
  }
  if (fence) throw Error('Unclosed fenced block in review');
  return {preamble, sections};
}

function splitEntries(lines, where) {
  const intro = [];
  const entries = [];
  let current = {title: null, lines: intro};
  let fence;
  for (const line of lines) {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = undefined;
      current.lines.push(line);
      continue;
    }
    if (marker) {
      fence = marker[1];
      current.lines.push(line);
      continue;
    }
    const heading = /^###\s+(.+?)\s*$/.exec(line);
    if (heading) {
      current = {title: heading[1], lines: []};
      entries.push(current);
    } else current.lines.push(line);
  }
  if (fence) throw Error('Unclosed fenced block in ' + where);
  if (intro.some(line => line.trim())) throw Error('Unexpected text before first entry in ' + where);
  return entries;
}

function takeDemos(lines, relatedFinding, baseDir) {
  const rest = [];
  const demos = [];
  for (let index = 0; index < lines.length; index++) {
    const open = /^ {0,3}(`{3,}|~{3,})\s*(.*)$/.exec(lines[index]);
    if (!open) {
      rest.push(lines[index]);
      continue;
    }
    const fenceChar = open[1][0], fenceLen = open[1].length, info = open[2].trim();
    if (!/^esk-demo(?:\s|$)/.test(info)) {
      rest.push(lines[index]);
      while (++index < lines.length) {
        rest.push(lines[index]);
        const close = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(lines[index]);
        if (close && close[1][0] === fenceChar && close[1].length >= fenceLen) break;
      }
      continue;
    }
    const content = [];
    let closed = false;
    while (++index < lines.length) {
      const close = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(lines[index]);
      if (close && close[1][0] === fenceChar && close[1].length >= fenceLen) { closed = true; break; }
      content.push(lines[index]);
    }
    if (!closed) throw Error('Unclosed esk-demo block');
    const attrs = parseDemoHeader(info, {allowFinding: true});
    if (relatedFinding && attrs.finding && attrs.finding !== relatedFinding) throw Error('Conflicting finding in esk-demo block');
    const html = loadDemoContent(attrs, content.join('\n'), baseDir);
    const demo = {id: attrs.id, html};
    if (attrs.title) demo.title = attrs.title;
    if (attrs.height) demo.height = attrs.height;
    const relation = relatedFinding ?? attrs.finding;
    if (relation) demo.relatedFinding = relation;
    demos.push(demo);
    rest.push('');
  }
  return {lines: rest, demos};
}

function parsePreamble(lines, meta) {
  const titleLines = [];
  let titleSeen = false;
  const rest = [];
  let fence;
  for (const line of lines) {
    if (/^```/.test(line.trim())) fence = fence ? undefined : '```';
    const heading = !fence && /^#\s+(.+?)\s*$/.exec(line);
    if (heading && !titleSeen) {
      titleLines.push(heading[1].trim());
      titleSeen = true;
    } else rest.push(line);
  }
  if (titleLines.length !== 1) throw Error('Expected one review title before the first section');
  const fields = fieldLines(rest, preambleFields, 'review summary');
  requireFields(fields, ['verdict', 'reason', 'scope'], 'review summary');
  if (fields.verdict !== meta.verdict) throw Error('Visible verdict does not match front matter verdict');
  return {title: titleLines[0], summary: fields.reason, scope: fields.scope, verdict: fields.verdict};
}

export function parseReview(raw, baseDir) {
  const {meta, lines} = parseFrontmatter(raw);
  for (const key of Object.keys(meta)) {
    if (!['schemaVersion', 'locale', 'repository', 'baseSha', 'headSha', 'verdict', 'demo'].includes(key)) throw Error('Unknown front matter field: ' + key);
  }
  if (meta.schemaVersion !== '1') throw Error('Expected front matter schemaVersion: 1');
  if (meta.demo !== undefined && !['true', 'false'].includes(meta.demo)) throw Error('Invalid demo flag in front matter');
  const body = lines.join('\n');
  const historyMatch = /<!--\s*esk-review-history\s*\n([\s\S]*?)\n-->\s*$/.exec(body);
  let history;
  if (historyMatch) {
    try { history = JSON.parse(historyMatch[1]); } catch { throw Error('Invalid generated review history'); }
    lines.splice(lines.length - historyMatch[0].split('\n').length, historyMatch[0].split('\n').length);
  }
  const {preamble, sections} = splitSections(lines);
  const base = parsePreamble(preamble, meta);
  const parsed = new Map();
  const demos = [];
  for (const section of sections) {
    const key = sectionKeys.get(normalizeLabel(section.title));
    if (!key) throw Error('Unknown review section: ' + section.title);
    if (parsed.has(key)) throw Error('Duplicate review section: ' + section.title);
    parsed.set(key, section.lines);
  }

  const findings = [];
  if (parsed.has('findings')) {
    for (const entry of splitEntries(parsed.get('findings'), '审查发现')) {
      const match = /^([A-Za-z][A-Za-z0-9_-]*)(?:\s*[·：:—–-]\s*|\s+)(.+)$/.exec(entry.title);
      if (!match) throw Error('Finding heading must start with a stable ID: ' + entry.title);
      const id = match[1], title = match[2].trim();
      const extracted = takeDemos(entry.lines, id, baseDir);
      demos.push(...extracted.demos);
      const fields = fieldLines(extracted.lines, findingFields, id);
      requireFields(fields, ['severity', 'blocking', 'location', 'trigger', 'impact', 'evidence', 'counterevidence'], id);
      const severityAliases = { '严重': 'critical', '高': 'high', '中': 'medium', '低': 'low' };
      const severity = severityAliases[fields.severity] ?? fields.severity.toLowerCase();
      if (!['critical', 'high', 'medium', 'low'].includes(severity)) throw Error('Invalid severity in ' + id);
      const blocking = boolValue(fields.blocking, id + ' blocking');
      if (blocking && !fields.blockingReason) throw Error('Blocking finding requires a blocking rationale: ' + id);
      findings.push({
        id, title, severity, blocking, location: fields.location.replace(/^`|`$/g, ''),
        trigger: fields.trigger, triggerHtml: inlineHtml(fields.trigger),
        impact: fields.impact, impactHtml: inlineHtml(fields.impact),
        blockingReason: fields.blockingReason ?? '', blockingReasonHtml: fields.blockingReason ? inlineHtml(fields.blockingReason) : '',
        evidence: fields.evidence, evidenceHtml: inlineHtml(fields.evidence),
        counterevidence: fields.counterevidence, counterevidenceHtml: inlineHtml(fields.counterevidence),
        recommendation: fields.recommendation ?? '', recommendationHtml: fields.recommendation ? inlineHtml(fields.recommendation) : '',
      });
    }
  }

  const changes = [];
  if (parsed.has('changes')) {
    const extracted = takeDemos(parsed.get('changes'), undefined, baseDir);
    demos.push(...extracted.demos);
    for (const entry of splitEntries(extracted.lines, '行为变化')) {
      const fields = fieldLines(entry.lines, changeFields, entry.title);
      requireFields(fields, ['before', 'after'], entry.title);
      changes.push({title: entry.title, before: fields.before, beforeHtml: inlineHtml(fields.before), after: fields.after, afterHtml: inlineHtml(fields.after), risk: fields.risk ?? '', riskHtml: fields.risk ? inlineHtml(fields.risk) : ''});
    }
  }

  const evidence = [];
  if (parsed.has('evidence')) {
    const extracted = takeDemos(parsed.get('evidence'), undefined, baseDir);
    demos.push(...extracted.demos);
    for (const entry of splitEntries(extracted.lines, '验证结果')) {
      const fields = fieldLines(entry.lines, evidenceFields, entry.title);
      requireFields(fields, ['status', 'type', 'required', 'details'], entry.title);
      const status = fields.status.toUpperCase();
      if (!['PASS', 'FAIL', 'NOT RUN', 'INCONCLUSIVE'].includes(status)) throw Error('Invalid verification status in ' + entry.title);
      evidence.push({title: entry.title, status, type: fields.type, required: boolValue(fields.required, entry.title + ' required'), details: fields.details, detailsHtml: inlineHtml(fields.details), ...(fields.output ? {output: fields.output, outputHtml: blockHtml(fields.output)} : {})});
    }
  }

  const tour = [];
  if (parsed.has('tour')) {
    const extracted = takeDemos(parsed.get('tour'), undefined, baseDir);
    demos.push(...extracted.demos);
    for (const entry of splitEntries(extracted.lines, '代码导读')) {
      const fields = fieldLines(entry.lines, tourFields, entry.title);
      requireFields(fields, ['location', 'explanation'], entry.title);
      tour.push({title: entry.title, location: fields.location.replace(/^`|`$/g, ''), explanation: fields.explanation, explanationHtml: inlineHtml(fields.explanation)});
    }
  }

  const rechecks = [];
  if (parsed.has('rechecks')) {
    const extracted = takeDemos(parsed.get('rechecks'), undefined, baseDir);
    demos.push(...extracted.demos);
    for (const entry of splitEntries(extracted.lines, '复审')) {
      const findingId = entry.title.trim();
      const fields = fieldLines(entry.lines, recheckFields, findingId);
      requireFields(fields, ['status', 'evidence'], findingId);
      if (!['resolved', 'still_present'].includes(fields.status)) throw Error('Rechecks must be resolved or still_present: ' + findingId);
      rechecks.push({findingId, status: fields.status, evidence: fields.evidence});
    }
  }

  const textSections = {};
  for (const key of ['unknowns', 'limitations']) {
    if (!parsed.has(key)) continue;
    const extracted = takeDemos(parsed.get(key), undefined, baseDir);
    demos.push(...extracted.demos);
    const text = extracted.lines.join('\n').trim();
    if (!text) throw Error('Empty section: ' + key);
    textSections[key] = text;
    textSections[key + 'Html'] = blockHtml(text);
  }

  if (parsed.has('demos')) {
    const extracted = takeDemos(parsed.get('demos'), undefined, baseDir);
    if (extracted.lines.some(line => line.trim())) throw Error('交互式演示 section may contain only esk-demo blocks');
    demos.push(...extracted.demos);
  }
  if (parsed.has('history') && !history) throw Error('Review history must be generated by esk review compare');

  const review = {
    schemaVersion: 1,
    locale: meta.locale,
    demo: meta.demo === 'true',
    repository: meta.repository,
    baseSha: meta.baseSha,
    headSha: meta.headSha,
    verdict: meta.verdict,
    ...base,
    summaryHtml: inlineHtml(base.summary),
    scopeHtml: inlineHtml(base.scope),
    changes, findings, evidence, tour, rechecks,
    ...(textSections.unknowns ? {unknowns: textSections.unknowns, unknownsHtml: textSections.unknownsHtml} : {}),
    ...(textSections.limitations ? {limitations: textSections.limitations, limitationsHtml: textSections.limitationsHtml} : {}),
    ...(demos.length ? {demos} : {}),
    ...(history ? {history} : {}),
  };
  if (demos.length) validateDemos(demos, findings);
  return review;
}
