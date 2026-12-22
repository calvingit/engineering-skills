import {readFileSync} from 'node:fs';
import {isAbsolute, resolve, sep} from 'node:path';

const idPattern = /^[A-Za-z][A-Za-z0-9_-]*$/;
const findingIdPattern = /^[A-Za-z0-9_-]+$/;
const allowedAttrs = new Set(['id', 'title', 'height', 'src']);
const allowedReviewAttrs = new Set(['id', 'title', 'height', 'src', 'finding']);
const allowedKeys = new Set(['id', 'title', 'height', 'html', 'relatedFinding']);

export function parseDemoHeader(info, {allowFinding = false} = {}) {
  const rest = info.trim().slice('esk-demo'.length).trim();
  const allowed = allowFinding ? allowedReviewAttrs : allowedAttrs;
  const attrs = {};
  let index = 0;
  while (index < rest.length) {
    while (index < rest.length && /\s/.test(rest[index])) index++;
    if (index >= rest.length) break;
    const keyMatch = /^([A-Za-z][\w-]*)=/.exec(rest.slice(index));
    if (!keyMatch) throw Error('Invalid esk-demo attribute near: ' + rest.slice(index));
    const key = keyMatch[1];
    if (!allowed.has(key)) throw Error('Unknown esk-demo attribute: ' + key);
    if (Object.hasOwn(attrs, key)) throw Error('Duplicate esk-demo attribute: ' + key);
    index += keyMatch[0].length;
    let value = '';
    const quote = rest[index];
    if (quote === '"' || quote === "'") {
      index++;
      let closed = false;
      while (index < rest.length) {
        const ch = rest[index++];
        if (ch === '\\' && index < rest.length) {
          value += rest[index++];
          continue;
        }
        if (ch === quote) { closed = true; break; }
        value += ch;
      }
      if (!closed) throw Error('Unclosed quote in esk-demo attribute: ' + key);
    } else {
      const start = index;
      while (index < rest.length && !/\s/.test(rest[index])) index++;
      value = rest.slice(start, index);
      if (!value) throw Error('Missing value for esk-demo attribute: ' + key);
    }
    attrs[key] = value;
  }
  if (!attrs.id || !idPattern.test(attrs.id)) throw Error('Invalid or missing esk-demo id');
  if (attrs.title !== undefined && !attrs.title.trim()) throw Error('Empty esk-demo title');
  if (attrs.height !== undefined) {
    if (!/^\d+$/.test(attrs.height)) throw Error('Invalid esk-demo height');
    const height = Number(attrs.height);
    if (!Number.isInteger(height) || height < 120 || height > 2400) throw Error('esk-demo height must be between 120 and 2400');
    attrs.height = height;
  }
  if (attrs.finding !== undefined && !findingIdPattern.test(attrs.finding)) throw Error('Invalid esk-demo finding id');
  return attrs;
}

export function loadDemoContent(attrs, body, baseDir) {
  const inline = body.trim();
  if (attrs.src !== undefined) {
    if (inline) throw Error('esk-demo with src must have an empty body');
    if (!baseDir) throw Error('esk-demo src requires a file path');
    if (isAbsolute(attrs.src) || !/\.html?$/i.test(attrs.src)) throw Error('esk-demo src must be a relative HTML file');
    const root = resolve(baseDir);
    const full = resolve(root, attrs.src);
    if (!full.startsWith(root + sep)) throw Error('esk-demo src escapes source directory');
    const html = readFileSync(full, 'utf8').trim();
    if (!html) throw Error('Empty esk-demo file: ' + attrs.src);
    return html;
  }
  if (!inline) throw Error('Empty esk-demo block: ' + attrs.id);
  return inline;
}

export function validateDemos(demos, findings) {
  if (!Array.isArray(demos) || demos.length > 30) throw Error('Invalid demos list');
  const ids = new Set();
  let total = 0;
  for (const demo of demos) {
    if (!demo || typeof demo !== 'object' || Array.isArray(demo)) throw Error('Invalid demo entry');
    if (Object.keys(demo).some(key => !allowedKeys.has(key))) throw Error('Unknown demo field');
    if (typeof demo.id !== 'string' || !idPattern.test(demo.id) || ids.has(demo.id)) throw Error('Invalid or duplicate demo id');
    ids.add(demo.id);
    if (demo.title !== undefined && (typeof demo.title !== 'string' || !demo.title.trim())) throw Error('Invalid demo title');
    if (demo.height !== undefined && (!Number.isInteger(demo.height) || demo.height < 120 || demo.height > 2400)) throw Error('Invalid demo height');
    if (typeof demo.html !== 'string' || !demo.html.trim() || demo.html.length > 2000000) throw Error('Invalid or oversized demo content');
    total += demo.html.length;
    if (demo.relatedFinding !== undefined) {
      if (!Array.isArray(findings) || !findings.some(f => f.id === demo.relatedFinding)) throw Error('Unknown related finding');
    }
  }
  if (total > 6000000) throw Error('Demo content exceeds local 6 MB limit');
}
