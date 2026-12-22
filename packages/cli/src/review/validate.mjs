import {validateDemos} from '../shared/demo.mjs';
const id=s=>typeof s==='string'&&/^[A-Za-z0-9_-]+$/.test(s);
const txt=s=>typeof s==='string'&&!!s.trim();
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const unique=a=>new Set(a).size===a.length;
const require=(condition,message)=>{if(!condition)throw Error(message)};
export function validateExtras(r){
 if(r.demos!==undefined)validateDemos(r.demos,r.findings);
 if(r.history!==undefined){const h=r.history;require(h&&Array.isArray(h.rounds)&&h.rounds.length>0&&h.rounds.length<=20&&Array.isArray(h.changes)&&h.changes.length<=1000,'Invalid review history');require(h.rounds.every(x=>x&&/^[a-f0-9]{40}$/.test(x.headSha)&&/^[a-f0-9]{64}$/.test(x.reportId)&&['APPROVE','REQUEST CHANGES','INCONCLUSIVE'].includes(x.verdict)&&integer(x.blockers,0,10000)&&integer(x.required,0,10000)&&integer(x.passed,0,x.required))&&unique(h.rounds.map(x=>x.reportId)),'Invalid historical rounds');require(h.changes.every(x=>x&&id(x.id)&&txt(x.title)&&['new','changed','unchanged','not_reported'].includes(x.status))&&unique(h.changes.map(x=>x.id)),'Invalid finding changes');
  require(Object.keys(h).every(key=>['rounds','changes','checks'].includes(key)),'Invalid review history field');
  const prior=h.changes.filter(c=>c.status!=='new');
  if(h.checks!==undefined){
   const current=new Map(r.findings.map(f=>[f.id,f]));
   const oldIds=new Set(prior.map(c=>c.id));
   require(h.checks&&Object.keys(h.checks).length===1&&Array.isArray(h.checks.findings),
    'Rechecks must contain only finding results');
   const checks=h.checks.findings;
   require(Array.isArray(checks)&&unique(checks.map(x=>x?.findingId)),'Invalid rechecks');
   for(const check of checks){
    require(check&&oldIds.has(check.findingId)&&txt(check.evidence)&&
     ['resolved','still_present'].includes(check.status),'Invalid recheck or missing evidence');
    const finding=current.get(check.findingId);
    require((check.status==='still_present')===!!finding,'Recheck conflicts with current findings');
   }
  }
 }
}
