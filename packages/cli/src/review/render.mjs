import {scriptJSON} from '../shared/embed.mjs';
import {messagesFor,validateLocale} from '../shared/i18n.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {validateExtras} from './validate.mjs';
import {parseReview} from './markdown.mjs';
export function readReview(input){
 if(!/\.md$/i.test(input))throw Error('Review source must be a Markdown file');
 const raw=readFileSync(input,'utf8'), r=parseReview(raw,dirname(input));
 const fail=m=>{throw Error(m)}, str=(o,k)=>{if(typeof o[k]!=='string'||!o[k].trim())fail('Invalid '+k)};
 for(const k of ['repository','title','baseSha','headSha','summary','scope','verdict'])str(r,k);
 if(r.schemaVersion!==1)fail('Expected report schemaVersion 1');
 validateLocale(r.locale);
 if(!['APPROVE','REQUEST CHANGES','INCONCLUSIVE'].includes(r.verdict)||![r.baseSha,r.headSha].every(s=>/^[a-f0-9]{40}$/.test(s))||!/^[\w.-]+\/[\w.-]+$/.test(r.repository)||typeof r.demo!=='boolean')fail('Invalid report metadata');
 for(const [key,fields] of Object.entries({changes:['title','before','after'],tour:['title','location','explanation'],evidence:['title','type','status','details'],findings:['id','title','severity','location','trigger','impact','evidence','counterevidence']})){
  for(const item of r[key])for(const field of fields)str(item,field);
 }
 if(r.findings.some(f=>f.blocking&&!f.blockingReason?.trim()))fail('Blocking finding requires a blocking rationale');
 if(new Set(r.findings.map(f=>f.id)).size!==r.findings.length||r.findings.some(f=>!/^[A-Za-z0-9_-]+$/.test(f.id)||typeof f.blocking!=='boolean'||!['critical','high','medium','low'].includes(f.severity)))fail('Invalid finding');
 if(r.evidence.some(e=>typeof e.required!=='boolean'||!['PASS','FAIL','NOT RUN','INCONCLUSIVE'].includes(e.status)||('output' in e&&typeof e.output!=='string')))fail('Invalid evidence');
 const blocker=r.findings.some(f=>f.blocking),missing=r.evidence.some(e=>e.required&&e.status!=='PASS');
 if((blocker&&r.verdict!=='REQUEST CHANGES')||(r.verdict==='APPROVE'&&missing)||(r.verdict==='REQUEST CHANGES'&&!blocker))fail('Inconsistent verdict');
 const reportId=createHash('sha256').update(raw).digest('hex');
 const review={...r,reportId};
 validateExtras(review);
 return review;
}
function renderHtml(r){
 const read=f=>readFileSync(new URL(f,import.meta.url),'utf8');
 const messages=messagesFor(r.locale);
 const template=read('./template.html')
  .replace(/{{(\w+)}}/g,(_,key)=>{
   if(key==='locale')return r.locale;
   return messages[key].replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
  })
  .replace('__MESSAGES__',()=>scriptJSON(messages));
 const hasDemos=Boolean(r.demos?.length);
 const styles=['theme','navigation',...(hasDemos?['demo']:[])].map(name=>read('../shared/'+name+'.css')).join('\n');
 const scripts=[...(hasDemos?['../shared/demo-host.js']:[]),'../shared/theme.js','../shared/navigation.js','./ui.js'].map(read).join('\n');
 return template.replace('</head>',()=>'<style>'+styles+'</style></head>')
  .replace('__REVIEW_DATA__',()=>scriptJSON(r))
  .replace('</body>',()=>'<script>'+scripts+'</script></body>');
}
export function render(input,output){
 const r=readReview(input);
 writeFileSync(output,renderHtml(r));return r;
}
