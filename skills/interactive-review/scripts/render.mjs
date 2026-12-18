import {messagesFor,validateLocale} from './i18n.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {validateExtras} from './validate.mjs';
export function readReport(input){
 const raw=readFileSync(input,'utf8'), r=JSON.parse(raw);
 const fail=m=>{throw Error(m)}, str=(o,k)=>{if(typeof o[k]!=='string'||!o[k].trim())fail('Invalid '+k)};
 for(const k of ['repository','title','baseSha','headSha','summary','scope','verdict'])str(r,k);
 if(r.schemaVersion!==1)fail('Expected report schemaVersion 1');
 validateLocale(r.locale);
 if(!['APPROVE','REQUEST CHANGES','INCONCLUSIVE'].includes(r.verdict)||![r.baseSha,r.headSha].every(s=>/^[a-f0-9]{40}$/.test(s))||!/^[\w.-]+\/[\w.-]+$/.test(r.repository)||('demo' in r&&typeof r.demo!=='boolean'))fail('Invalid report metadata');
 for(const [key,fields] of Object.entries({changes:['title','before','after','risk'],tour:['title','location','explanation'],evidence:['title','type','status','details'],findings:['id','title','severity','location','impact','evidence','counterevidence']})){
  if(!Array.isArray(r[key]))fail('Missing '+key);for(const item of r[key])for(const field of fields)str(item,field);
 }
 if(new Set(r.findings.map(f=>f.id)).size!==r.findings.length||r.findings.some(f=>!/^[A-Za-z0-9_-]+$/.test(f.id)||typeof f.blocking!=='boolean'||!['critical','high','medium','low'].includes(f.severity)))fail('Invalid finding');
 if(r.evidence.some(e=>typeof e.required!=='boolean'||!['PASS','FAIL','NOT RUN','INCONCLUSIVE'].includes(e.status)||('output' in e&&typeof e.output!=='string')))fail('Invalid evidence');
 const blocker=r.findings.some(f=>f.blocking),missing=r.evidence.some(e=>e.required&&e.status!=='PASS');
 if((blocker&&r.verdict!=='REQUEST CHANGES')||(r.verdict==='APPROVE'&&missing)||(r.verdict==='REQUEST CHANGES'&&!blocker))fail('Inconsistent verdict');
 validateExtras(r);
 return {...r,reportId:createHash('sha256').update(raw).digest('hex')};
}
export function renderHtml(r,{interactive=false,draft=null,revision=0}={}){
 const read=f=>readFileSync(new URL(f,import.meta.url),'utf8');
 const messages=messagesFor(r.locale);
 const template=read('./template.html')
  .replace(/{{(\w+)}}/g,(_,key)=>{
   if(key==='locale')return r.locale;
   return messages[key].replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
  })
  .replace('__MESSAGES__',()=>JSON.stringify(messages).replaceAll('<','\\u003c'));
 const pele=read('./vendor/pele/pele.global.js');
 if(/<\/script/i.test(pele))throw Error('Pele bundle contains a script closing tag');
 const license=read('./vendor/pele/LICENSE').replaceAll('&','&amp;').replaceAll('<','&lt;');
 const initial=JSON.stringify({interactive,draft,revision}).replaceAll('<','\\u003c');
 const feedback='<script>'+read('./send.js').replace('__SESSION__',()=>initial)+'</script>';
 return template.replace('</head>',()=>'<style>'+read('./visuals.css')+'</style></head>').replace('__REVIEW_DATA__',()=>JSON.stringify(r).replaceAll('<','\\u003c')).replace('</body>',()=>'<pre hidden id="pele-license">'+license+'</pre><script>'+pele+'</script><script>'+read('./visuals.js')+'</script>'+feedback+'</body>');
}
export function render(input,output){
 const r=readReport(input);
 writeFileSync(output,renderHtml(r));return r;
}
import {pathToFileURL} from 'node:url';
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const [input,output]=process.argv.slice(2);if(!input||!output)throw Error('Usage: node render.mjs report.json review.html');render(input,output);}
