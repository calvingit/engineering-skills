import {readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {extractSpec} from './extract.mjs';
import {start,end,stripGenerated} from './markers.mjs';
import {readAsset,scriptJSON,diagrams} from '../shared/embed.mjs';
import {messagesFor} from '../shared/i18n.mjs';
import {validateComponents} from '../shared/validate.mjs';

function readComponents(source) {
  const matches = [...source.matchAll(/<script\b[^>]*\sdata-esk-visuals\b[^>]*>([\s\S]*?)<\/script>/gi)];
  if (!matches.length) return {};
  if (matches.length!==1 || !/\stype=["']application\/json["']/i.test(matches[0][0].split('>')[0]))
    throw Error('Expected one application/json script with data-esk-visuals');
  const data = JSON.parse(matches[0][1]);
  if (!data || Array.isArray(data) || typeof data!=='object' ||
      Object.keys(data).some(key=>!['architecture','flow','simulation','sequence','comparisons'].includes(key)))
    throw Error('Unknown spec visualization');
  validateComponents(data);
  return data;
}

export function specSession(input) {
  const source = stripGenerated(readFileSync(input,'utf8'));
  const {data} = extractSpec(source,input);
  if (data.problems.length) throw Error(data.problems.join('\n'));
  const closing = /<\/body\s*>\s*(?:<\/html\s*>)?\s*$/i.exec(source);
  if (!closing) throw Error('Expected closing body tag');
  const documentId = createHash('sha256').update(source).digest('hex');
  const ids = [...data.requirements,...data.acceptance].map(item=>item.id);
  const questions = {};
  const markup = source.replace(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>/gi,'');
  for (const [,question,body] of markup.matchAll(/<section\b[^>]*\sdata-question=["'](Q\d+)["'][^>]*>([\s\S]*?)<\/section>/gi)) {
    const choices = [...body.matchAll(/\sdata-choice=["']([^"']+)["']/g)].map(match=>match[1]);
    if (questions[question] || !choices.length || new Set(choices).size!==choices.length)
      throw Error('Invalid question '+question);
    questions[question] = choices;
  }
  const components = readComponents(source);
  const visuals = Object.keys(components).length>0;
  const payload = {documentId,ids,questions,meta:data.meta};
  const assets = diagrams(components);
  const render = (session={interactive:false})=>{
    const script = [
      readAsset('./client.js'), visuals ? readAsset('./components.js') : '',
      readAsset('../spec/ui.js'),
      'mountSpec('+scriptJSON({payload,session,components,messages:messagesFor('zh-CN')})+');'
    ].join('\n');
    const style = readAsset('../spec/ui.css')+(visuals?'\n.esk-visuals { '+readAsset('./visuals.css')+' }':'');
    const block = start+assets+'<style>'+style+'</style><script>(()=>{\n'+script+'\n})();</script>'+end;
    return source.slice(0,closing.index)+block+source.slice(closing.index);
  };
  function validate(value) {
    if (value?.schemaVersion!==1 || value.documentId!==documentId || value.draft!==undefined ||
        !['feedback','request_changes','confirm'].includes(value.outcome) ||
        typeof value.note!=='string' || !Array.isArray(value.items) || value.items.length!==ids.length ||
        !Array.isArray(value.answers) || value.answers.length!==Object.keys(questions).length) return;
    const items=[],answers=[];
    for (const [index,id] of ids.entries()) {
      const item=value.items[index];
      if (item?.id!==id || !['undecided','agree','revise','discuss'].includes(item.action) || typeof item.comment!=='string') return;
      items.push({id,action:item.action,comment:item.comment});
    }
    for (const [index,id] of Object.keys(questions).entries()) {
      const answer=value.answers[index];
      if (answer?.id!==id || !(answer.choice==='' || questions[id].includes(answer.choice))) return;
      answers.push({id,choice:answer.choice});
    }
    if (value.outcome==='confirm' && (items.some(item=>['revise','discuss'].includes(item.action)) ||
        answers.some(answer=>!answer.choice))) return;
    return {schemaVersion:1,documentId,meta:data.meta,outcome:value.outcome,note:value.note,items,answers};
  }
  return {documentId,render,validate};
}

export function enhance({input,output,'in-place':inPlace}) {
  if (!!output===!!inPlace) throw Error('Choose --in-place or --output FILE');
  const html = specSession(input).render();
  writeFileSync(output??input,html,{flag:inPlace?'w':'wx'});
}
