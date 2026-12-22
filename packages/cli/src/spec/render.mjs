import {readFileSync, writeFileSync} from 'node:fs';
import {dirname} from 'node:path';
import {compileSpec} from './markdown.mjs';
import {extractSpec} from './extract.mjs';
import {readAsset,scriptJSON} from '../shared/embed.mjs';
import {specMessages,validateLocale} from '../shared/i18n.mjs';
import {validateDemos} from '../shared/demo.mjs';

function readDemos(source) {
  const matches = [...source.matchAll(/<script\b[^>]*\sdata-esk-demos\b[^>]*>([\s\S]*?)<\/script>/gi)];
  const slots = [...source.matchAll(/<div data-esk-demo="([\w-]+)"><\/div>/g)].map(m=>m[1]);
  if (!matches.length && !slots.length) return [];
  if (matches.length!==1 || !/\stype=["']application\/json["']/i.test(matches[0][0].split('>')[0]))
    throw Error('Expected one application/json script with data-esk-demos');
  const demos = JSON.parse(matches[0][1]);
  validateDemos(demos);
  const ids = new Set(demos.map(d=>d.id));
  if (slots.length!==ids.size || slots.some(slot=>!ids.delete(slot)))
    throw Error('Missing or duplicate demo slot');
  return demos;
}

export function readSpec(input,localeOverride) {
  const raw = readFileSync(input,'utf8');
  return /\.md$/i.test(input) ? compileSpec(raw,localeOverride,dirname(input)) : raw;
}

export function prepareSpec(input,localeOverride) {
  const source = readSpec(input,localeOverride);
  const {data,summary} = extractSpec(source,input);
  if (data.problems.length) throw Error(data.problems.join('\n'));
  const closing = /<\/body\s*>\s*(?:<\/html\s*>)?\s*$/i.exec(source);
  if (!closing) throw Error('Expected closing body tag');
  const locale = /<html\b[^>]*\slang\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(source)?.slice(1).find(value=>value!==undefined);
  validateLocale(locale);
  const demos = readDemos(source);
  const hasDemos = demos.length>0;
  const render = ()=>{
    const script = [
      hasDemos ? readAsset('./demo-host.js') : '',
      readAsset('./theme.js'), readAsset('./navigation.js'),
      readAsset('../spec/ui.js'),
      'mountSpec('+scriptJSON({demos,messages:specMessages(locale)})+');'
    ].filter(Boolean).join('\n');
    const style = [
      readAsset('./theme.css'),
      readAsset('./navigation.css'),
      hasDemos ? readAsset('./demo.css') : '',
    ].filter(Boolean).join('\n');
    const block = '<style>'+style+'</style><script>(()=>{\n'+script+'\n})();</script>';
    return source.slice(0,closing.index)+block+source.slice(closing.index);
  };
  return {render,summary};
}

export function renderSpec({input,output,locale:localeOverride}) {
  if (!/\.md$/i.test(input)) throw Error('Spec render requires a Markdown source file');
  if (!output) throw Error('Missing output path');
  const html = prepareSpec(input,localeOverride).render();
  writeFileSync(output,html,{flag:'wx'});
}
