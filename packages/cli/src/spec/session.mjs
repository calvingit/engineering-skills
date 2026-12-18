import {readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {extractSpec} from './extract.mjs';
import {start,end,stripGenerated} from './markers.mjs';
import {readAsset,scriptJSON,diagrams} from '../shared/embed.mjs';
import {messagesFor,validateLocale} from '../shared/i18n.mjs';
import {validateComponents} from '../shared/validate.mjs';

function readQuestions(source) {
  const questions = {};
  let typed = false;
  const markup = source.replace(/<!--[\s\S]*?-->|<(script|style|textarea|title)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'');
  const tags = /<\/?([a-z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/gi;
  let active;
  for (const [tag,name,attrs] of markup.matchAll(tags)) {
    const section = name.toLowerCase()==='section';
    if (tag.startsWith('</')) {
      if (section && active) {
        if (questions[active].type==='choice' && !questions[active].choices.length) throw Error('Missing choices for '+active);
        active=undefined;
      }
      continue;
    }
    if (section && active) throw Error('Nested section in '+active);
    const attributes={};
    for (const [,key,quoted,single,bare] of attrs.matchAll(/\s+([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/g)) {
      const attribute=key.toLowerCase();
      if (!['data-question','data-choice','data-question-type','data-required'].includes(attribute)) continue;
      const value=quoted??single??bare;
      if (attribute in attributes || !value?.trim() || /[&\r\n\0]/.test(value)) throw Error('Invalid '+attribute+' on '+name);
      attributes[attribute]=value;
    }
    const question=attributes['data-question'],choice=attributes['data-choice'];
    const type=attributes['data-question-type'],required=attributes['data-required'];
    if ((type!==undefined || required!==undefined) && !question) throw Error('Question options without data-question');
    if (question) {
      if (!section || !/^Q\d+$/.test(question) || questions[question] || choice!==undefined) throw Error('Invalid question '+question);
      if (type!==undefined && !['choice','text'].includes(type)) throw Error('Invalid question type '+type);
      if (required!==undefined && !['true','false'].includes(required)) throw Error('Invalid required flag '+required);
      typed ||= type!==undefined || required!==undefined;
      active=question;
      questions[active]={type:type??'choice',required:required!=='false',choices:[]};
    } else if (choice!==undefined) {
      if (!active || questions[active].type!=='choice' || questions[active].choices.includes(choice)) throw Error('Invalid choice '+choice);
      questions[active].choices.push(choice);
    }
  }
  if (active) throw Error('Unclosed question '+active);
  return {questions,schemaVersion:typed?2:1};
}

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
  const {data,summary} = extractSpec(source,input);
  if (data.problems.length) throw Error(data.problems.join('\n'));
  const closing = /<\/body\s*>\s*(?:<\/html\s*>)?\s*$/i.exec(source);
  if (!closing) throw Error('Expected closing body tag');
  const ids = [...data.requirements,...data.acceptance].map(item=>item.id);
  const {questions,schemaVersion} = readQuestions(source);
  const locale = /<html\b[^>]*\slang\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(source)?.slice(1).find(value=>value!==undefined);
  validateLocale(locale);
  const hash = createHash('sha256');
  if (schemaVersion===2) hash.update('esk:typed-questions:v2\0');
  else if (Object.keys(questions).length) hash.update('esk:explicit-choices:v1\0');
  const documentId = hash.update(source).digest('hex');
  const components = readComponents(source);
  const visuals = Object.keys(components).length>0;
  const payload = {documentId,ids,questions,schemaVersion,locale,meta:data.meta};
  const assets = diagrams(components);
  const render = (session={interactive:false})=>{
    const script = [
      readAsset('./client.js'), visuals ? readAsset('./components.js') : '',
      readAsset('./theme.js'),
      readAsset('../spec/ui.js'),
      'mountSpec('+scriptJSON({payload,session,components,messages:messagesFor(locale)})+');'
    ].join('\n');
    const style = readAsset('./theme.css')+'\n'+readAsset('../spec/ui.css')+(visuals?'\n.esk-visuals { '+readAsset('./visuals.css')+' }':'');
    const block = start+assets+'<style>'+style+'</style><script>(()=>{\n'+script+'\n})();</script>'+end;
    return source.slice(0,closing.index)+block+source.slice(closing.index);
  };
  function validate(value) {
    if (value?.schemaVersion!==schemaVersion || value.documentId!==documentId || value.draft!==undefined ||
        (schemaVersion===2 && value.locale!==locale) ||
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
      const question=questions[id];
      if (answer?.id!==id || (schemaVersion===2 && answer.type!==question.type)) return;
      if (question.type==='choice') {
        if (!(answer.choice==='' || question.choices.includes(answer.choice)) || answer.text!==undefined) return;
        answers.push(schemaVersion===2?{id,type:'choice',choice:answer.choice}:{id,choice:answer.choice});
      } else {
        if (typeof answer.text!=='string' || answer.choice!==undefined) return;
        answers.push({id,type:'text',text:answer.text});
      }
    }
    if (value.outcome==='confirm' && (items.some(item=>['revise','discuss'].includes(item.action)) ||
        answers.some(answer=>questions[answer.id].required && !(questions[answer.id].type==='text'?answer.text.trim():answer.choice)))) return;
    return {schemaVersion,documentId,...(schemaVersion===2?{locale}:{}),meta:data.meta,outcome:value.outcome,note:value.note,items,answers};
  }
  return {documentId,render,validate,summary};
}

export function enhance({input,output,'in-place':inPlace}) {
  if (!!output===!!inPlace) throw Error('Choose --in-place or --output FILE');
  const html = specSession(input).render();
  writeFileSync(output??input,html,{flag:inPlace?'w':'wx'});
}
