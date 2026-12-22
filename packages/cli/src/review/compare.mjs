import {parseArgs} from 'node:util';
import {readFileSync,writeFileSync} from 'node:fs';
import {messagesFor} from '../shared/i18n.mjs';
import {readReview} from './render.mjs';
import {validateExtras} from './validate.mjs';
import {dirname} from 'node:path';
import {parseReview} from './markdown.mjs';

const {positionals,values}=parseArgs({allowPositionals:true,options:{output:{type:'string'}}});
if(values.output){if(positionals.length!==2)throw Error('Expected previous and current reviews');positionals.push(values.output)}
const [oldPath,newPath,out]=positionals;
if(positionals.length!==3)throw Error('Usage: esk review compare PREVIOUS.md CURRENT.md HISTORY.md [--output HISTORY.md]');
if(![oldPath,newPath,out].every(path=>/\.md$/i.test(path)))throw Error('Review comparison requires Markdown input and output paths');

const a=readReview(oldPath),b=readReview(newPath);
if(b.history)throw Error('Compare a fresh current review without generated history');
if(a.reportId===b.reportId||a.repository!==b.repository||a.baseSha!==b.baseSha||!!a.demo!==!!b.demo||a.scope!==b.scope)
 throw Error('Reviews must be distinct and share repository, baseline, scope and demo status');

const old=new Map(a.findings.map(f=>[f.id,f])),current=new Map(b.findings.map(f=>[f.id,f]));
const fields=['title','severity','blocking','location','trigger','impact','blockingReason','evidence','counterevidence','recommendation'];
const changes=[...new Set([...old.keys(),...current.keys()])].map(id=>{
 const x=old.get(id),y=current.get(id);
 return {id,title:(y??x).title,status:!x?'new':!y?'not_reported':fields.some(k=>(x[k]??'')!==(y[k]??''))?'changed':'unchanged'};
});
const round=r=>({headSha:r.headSha,reportId:r.reportId,verdict:r.verdict,
 blockers:r.findings.filter(f=>f.blocking).length,
 required:r.evidence.filter(e=>e.required).length,
 passed:r.evidence.filter(e=>e.required&&e.status==='PASS').length});
const rounds=[...(a.history?.rounds??[]),round(a)].slice(-20);
const history={rounds,changes,...(b.rechecks.length?{checks:{findings:b.rechecks}}:{})};
validateExtras({...b,history});

function text(value){return value.replace(/\r?\n/g,' ').replace(/\s+/g,' ').trim()}
function renderHistory(r,locale){
 const messages=messagesFor(locale);
 const tr=(key,...args)=>messages[key].replace(/\{(\d+)\}/g,(_,index)=>args[index]);
 const lines=[`## ${tr('history')}`,'',tr('historyHint'),''];
 for(const item of r.rounds)lines.push(`- \`${item.headSha.slice(0,7)}\` · ${tr(item.verdict)} · ${tr('round',item.blockers,item.passed,item.required)} · \`${item.reportId.slice(0,8)}\``);
 lines.push(`- ${tr('current')}\`${b.headSha.slice(0,7)}\` · ${tr(b.verdict)} · ${tr('round',b.findings.filter(f=>f.blocking).length,b.evidence.filter(e=>e.required&&e.status==='PASS').length,b.evidence.filter(e=>e.required).length)}`);
 if(r.changes.length){
  const checks=new Map(r.checks?.findings.map(c=>[c.findingId,c]));
  lines.push('');
  for(const change of r.changes){
   lines.push(`- ${change.id} · ${tr(change.status)} · ${text(change.title)}`);
   if(change.status!=='new'){
    const check=checks.get(change.id);
    lines.push(`  - ${tr('recheck')} · ${tr(check?.status??'unverified')}${check?` · ${text(check.evidence)}`:''}`);
   }
  }
 }
 const payload=JSON.stringify(r).replaceAll('--','\\u002d\\u002d').replaceAll('<','\\u003c');
 lines.push('',`<!-- esk-review-history\n${payload}\n-->`,'');
 return lines.join('\n');
}
const raw=readFileSync(newPath,'utf8').replace(/\r\n?/g,'\n');
const source=raw.replace(/\n*##\s+(?:审查历史|Review history)\s*\n[\s\S]*$/,'').trimEnd()+'\n';
const markdown=source+'\n'+renderHistory(history,b.locale);
const parsed=parseReview(markdown,dirname(newPath));
if(parsed.history.rounds.length!==history.rounds.length)throw Error('Generated history could not be read back');
validateExtras(parsed);
writeFileSync(out,markdown,{flag:'wx',mode:0o600});
