import {validateLocale} from '../shared/i18n.mjs';
import {Marked,Renderer} from 'marked';
import {readAsset,scriptJSON} from '../shared/embed.mjs';
import {loadDemoContent,parseDemoHeader,validateDemos} from '../shared/demo.mjs';

const escape = value => value.replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[c]);

// Only top-level spec blocks are interpreted. Markdown never executes JSX or HTML.
const md = new Marked({renderer:{
  html() { throw Error('Raw HTML is not allowed in a Markdown spec'); },
  image() { throw Error('Use an esk-demo block for embedded visuals or images'); },
  link({href,tokens}) {
    if (!/^(?:#[A-Za-z][\w-]*$|https?:\/\/|mailto:)/i.test(href)) throw Error('Unsafe link');
    return `<a href="${escape(href)}">${this.parser.parseInline(tokens)}</a>`;
  },
  listitem(token) {
    const html = Renderer.prototype.listitem.call(this,token);
    return token.specId ? html.replace('<li>',`<li id="${token.specId}">`) : html;
  }
}});

// Blank lines keep standalone tags out of adjacent Markdown paragraphs and lists.
function separateBlocks(lines) {
  let fence;
  return lines.map(line=>{
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (marker && marker[1][0]===fence[0] && marker[1].length>=fence.length && !marker[2].trim()) fence=undefined;
    } else if (marker) fence=marker[1];
    else if (/^<(?:a id=)/.test(line)) return '\n'+line+'\n';
    return line;
  }).join('\n');
}

export function compileSpec(markdown,localeOverride,baseDir) {
  const lines = markdown.replace(/\r\n?/g,'\n').split('\n');
  const spec = /^<Spec locale="(zh-CN|en)" \/>$/.exec(lines[0]);
  if (spec) lines.shift();
  else if (/^<Spec\b/.test(lines[0])) throw Error('Invalid Spec declaration. Expected locale="zh-CN" or locale="en"');
  const locale = localeOverride ?? spec?.[1] ?? 'zh-CN';
  validateLocale(locale);
  const tokens = md.lexer(separateBlocks(lines)).filter(t=>t.type!=='space');
  const [title,meta,...body] = tokens;
  if (title?.depth!==1 || !title.text.trim() || meta?.type!=='paragraph')
    throw Error('Expected a title and revision paragraph');
  const header = md.parser([meta]).replace(/^<p>/,'<p class="meta">')+md.parser([title]);
  const demos=[], html=[];
  let anchor, article;
  function closeArticle() {
    if (article) html.push('</article>');
    article=false;
  }
  for (const token of body) {
    const raw=token.raw.trim();
    const mark=/^<a id="((?:R|AC|Q)\d+)"><\/a>$/.exec(raw);
    if (mark && token.type==='paragraph') {
      if (anchor) throw Error('Misplaced anchor '+mark[1]);
      anchor=mark[1];
      continue;
    }
    if (token.type==='heading' && token.depth<=3) {
      if (token.depth===1) throw Error('Unexpected heading '+raw);
      closeArticle();
      const id=token.depth===3 && /^((?:R|Q)\d+)(?:\s|$)/.exec(token.text)?.[1];
      if (anchor && anchor!==id) throw Error('Mismatched anchor '+anchor);
      anchor=undefined;
      if (id) {
        article=true;
        html.push(`<article id="${id}">`);
      }
      const slug=token.depth===2 && /\s+\{#([A-Za-z][\w-]*)\}$/.exec(token.text);
      if (slug) {
        if (/^(?:(?:R|AC|Q)\d+$|esk-)/.test(slug[1])) throw Error('Reserved section id');
        const label=token.text.slice(0,slug.index);
        html.push(`<h2 id="${slug[1]}">${md.parseInline(label)}</h2>`);
      } else html.push(md.parser([token]));
      continue;
    }
    if (token.type==='list') {
      for (const item of token.items) {
        const id=/^(AC\d+)(?:\s|·|$)/.exec(item.text)?.[1];
        if (anchor && anchor!==id) throw Error('Mismatched anchor '+anchor);
        anchor=undefined;
        if (id) {
          closeArticle();
          item.specId=id;
        }
      }
    }
    if (anchor) throw Error('Misplaced anchor '+anchor);
    if (token.type==='code' && /^esk-demo(?:\s|$)/.test((token.lang??'').trim())) {
      if (!/\n {0,3}(`{3,}|~{3,})\s*$/.test(token.raw)) throw Error('Invalid esk-demo block');
      const attrs = parseDemoHeader(token.lang);
      const content = loadDemoContent(attrs, token.text, baseDir);
      const demo = {id: attrs.id, html: content};
      if (attrs.title) demo.title = attrs.title;
      if (attrs.height) demo.height = attrs.height;
      demos.push(demo);
      html.push(`<div data-esk-demo="${demo.id}"></div>`);
      continue;
    }
    html.push(md.parser([token]));
  }
  if (anchor) throw Error('Incomplete anchor');
  closeArticle();
  if (demos.length) validateDemos(demos);
  const data=demos.length ? `<script type="application/json" data-esk-demos>${scriptJSON(demos)}</script>` : '';
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(title.text)}</title><style>${readAsset('../spec/markdown.css')}</style></head>
<body><header>${header}</header><main>${html.join('\n')}</main>${data}</body></html>`;
}
