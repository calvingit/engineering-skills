import {readFileSync, writeFileSync} from 'node:fs';
import {compileSpec} from './markdown.mjs';
import {extractSpec} from './extract.mjs';
import {start,end,stripGenerated} from './markers.mjs';
import {readAsset,scriptJSON,diagrams} from '../shared/embed.mjs';
import {specMessages,validateLocale} from '../shared/i18n.mjs';
import {validateComponents} from '../shared/validate.mjs';

function readComponents(source) {
  const matches = [...source.matchAll(/<script\b[^>]*\sdata-esk-visuals\b[^>]*>([\s\S]*?)<\/script>/gi)];
  const slots = [...source.matchAll(/<div data-esk-visual="([\w-]+)"><\/div>/g)].map(m=>m[1]);
  if (!matches.length && !slots.length) return {};
  if (matches.length!==1 || !/\stype=["']application\/json["']/i.test(matches[0][0].split('>')[0]))
    throw Error('Expected one application/json script with data-esk-visuals');
  const data = JSON.parse(matches[0][1]);
  if (!data || Array.isArray(data) || typeof data!=='object' ||
      Object.keys(data).some(key=>!['architecture','flow','simulation','sequence','comparisons','visuals'].includes(key)))
    throw Error('Unknown spec visualization');
  validateComponents(data);
  const ids = new Set((data.visuals??[]).map(v=>v.id));
  if (slots.length!==ids.size || slots.some(slot=>!ids.delete(slot)))
    throw Error('Missing or duplicate visualization slot');
  return data;
}

export function readSpec(input,localeOverride) {
  const raw = readFileSync(input,'utf8');
  return /\.md$/i.test(input) ? compileSpec(raw,localeOverride) : raw;
}

export function prepareSpec(input,localeOverride) {
  const source = stripGenerated(readSpec(input,localeOverride));
  const {data,summary} = extractSpec(source,input);
  if (data.problems.length) throw Error(data.problems.join('\n'));
  const closing = /<\/body\s*>\s*(?:<\/html\s*>)?\s*$/i.exec(source);
  if (!closing) throw Error('Expected closing body tag');
  const locale = /<html\b[^>]*\slang\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(source)?.slice(1).find(value=>value!==undefined);
  validateLocale(locale);
  const components = readComponents(source);
  const visuals = Object.keys(components).length>0;
  const assets = diagrams(components);
  const render = ()=>{
    const script = [
      visuals ? readAsset('./components.js') : '',
      readAsset('./theme.js'), readAsset('./navigation.js'),
      readAsset('../spec/ui.js'),
      'mountSpec('+scriptJSON({components,messages:specMessages(locale)})+');'
    ].join('\n');
    const style = readAsset('./theme.css')+readAsset('./navigation.css')+'\n'+readAsset('../spec/ui.css')+(visuals?'\n.esk-visuals { '+readAsset('./visuals.css')+' }':'');
    const block = start+assets+'<style>'+style+'</style><script>(()=>{\n'+script+'\n})();</script>'+end;
    return source.slice(0,closing.index)+block+source.slice(closing.index);
  };
  return {render,summary};
}

export function enhance({input,output,locale:localeOverride,'in-place':inPlace}) {
  if (!!output===!!inPlace) throw Error('Choose --in-place or --output FILE');
  if (inPlace && /\.md$/i.test(input)) throw Error('Cannot replace Markdown in place. Use spec render.');
  const html = prepareSpec(input,localeOverride).render();
  writeFileSync(output??input,html,{flag:inPlace?'w':'wx'});
}
