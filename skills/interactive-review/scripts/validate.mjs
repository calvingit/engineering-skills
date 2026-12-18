import {validateFeedback} from './feedback.mjs';
const id=s=>typeof s==='string'&&/^[A-Za-z0-9_-]+$/.test(s);
const txt=s=>typeof s==='string'&&!!s.trim();
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const unique=a=>new Set(a).size===a.length;
const require=(condition,message)=>{if(!condition)throw Error(message)};
export function validateExtras(r){
 for(const x of [...r.tour,...r.findings])if(x.source!==undefined){
  const s=x.source;require(s&&txt(s.path)&&s.path.split('/').every(p=>p&&p!=='.'&&p!=='..'&&!/[\\\x00-\x1f]/.test(p))&&integer(s.start,1,1e7)&&integer(s.end??s.start,s.start,1e7)&&['base','head'].includes(s.revision),'Invalid source reference');
 }
 for(const key of ['architecture','flow']){
  const a=r[key];
  if(a===undefined)continue;
  require(a&&Array.isArray(a.nodes)&&a.nodes.length>0&&a.nodes.length<=12&&Array.isArray(a.edges)&&a.edges.length<=24,'Invalid graph size');
  require(a.nodes.every(n=>n&&id(n.id)&&txt(n.title)&&txt(n.detail)&&integer(n.layer,0,3))&&unique(a.nodes.map(n=>n.id)),'Invalid graph nodes');
  const ids=new Set(a.nodes.map(n=>n.id));require(a.edges.every(e=>e&&ids.has(e.from)&&ids.has(e.to)&&e.from!==e.to&&txt(e.label)&&(key==='flow'?e.change===undefined:['added','removed','unchanged'].includes(e.change))),'Invalid graph edges');
 }
 if(r.sequence!==undefined){
  const {participants, messages}=r.sequence??{};
  require(Array.isArray(participants)&&integer(participants.length,2,8)&&participants.every(txt)&&unique(participants),'Invalid sequence participants');
  require(Array.isArray(messages)&&integer(messages.length,1,40)&&messages.every(m=>m&&participants.includes(m.from)&&participants.includes(m.to)&&m.from!==m.to&&txt(m.label)&&txt(m.detail)),'Invalid sequence messages');
 }
 if(r.simulation!==undefined){
  const s=r.simulation;require(s&&Array.isArray(s.states)&&s.states.length>0&&s.states.length<=20&&Array.isArray(s.transitions)&&s.transitions.length<=60,'Invalid state model');
  require(s.states.every(n=>n&&id(n.id)&&txt(n.label))&&unique(s.states.map(n=>n.id)),'Invalid states');
  const ids=new Set(s.states.map(n=>n.id));require(ids.has(s.initial)&&s.transitions.every(t=>t&&ids.has(t.from)&&ids.has(t.to)&&txt(t.event)&&txt(t.explanation))&&unique(s.transitions.map(t=>JSON.stringify([t.from,t.event]))),'Invalid or ambiguous transitions');
 }
 if(r.history!==undefined){const h=r.history;require(h&&Array.isArray(h.rounds)&&h.rounds.length>0&&h.rounds.length<=20&&Array.isArray(h.changes)&&h.changes.length<=1000,'Invalid review history');require(h.rounds.every(x=>x&&/^[a-f0-9]{40}$/.test(x.headSha)&&/^[a-f0-9]{64}$/.test(x.reportId)&&['APPROVE','REQUEST CHANGES','INCONCLUSIVE'].includes(x.verdict)&&integer(x.blockers,0,10000)&&integer(x.required,0,10000)&&integer(x.passed,0,x.required))&&unique(h.rounds.map(x=>x.reportId)),'Invalid historical rounds');require(h.changes.every(x=>x&&id(x.id)&&txt(x.title)&&['new','changed','unchanged','not_reported'].includes(x.status))&&unique(h.changes.map(x=>x.id)),'Invalid finding changes');
  const prior=h.changes.filter(c=>c.status!=='new');
  if(h.feedback!==undefined){
   const last=h.rounds.at(-1);
   const previous={...last,repository:r.repository,baseSha:r.baseSha,demo:r.demo,findings:prior,evidence:[]};
   const feedback=validateFeedback(previous,h.feedback);
   require(feedback&&feedback.approvalConflict===h.feedback.approvalConflict,'Invalid previous feedback');
  }
  if(h.checks!==undefined){
   const current=new Map(r.findings.map(f=>[f.id,f]));
   const oldIds=new Set(prior.map(c=>c.id));
   const decisions=new Map(h.feedback?.findings.map(f=>[f.findingId,f]));
   require(h.checks?.previousReportId===h.rounds.at(-1).reportId&&h.checks.headSha===r.headSha,
    'Rechecks must match the previous report and current head');
   const checks=h.checks.findings;
   require(Array.isArray(checks)&&unique(checks.map(x=>x?.findingId)),'Invalid rechecks');
   for(const check of checks){
    require(check&&oldIds.has(check.findingId)&&txt(check.evidence)&&
     ['resolved','still_present','risk_confirmed'].includes(check.status),'Invalid recheck or missing evidence');
    const finding=current.get(check.findingId);
    const decision=decisions.get(check.findingId);
    if(check.status==='risk_confirmed'){
     require(decision?.action==='accept_risk'&&txt(decision.reason)&&!finding?.blocking,'Risk acceptance requires a reason and no current blocker for this finding');
    }else require((check.status==='still_present')===!!finding,'Recheck conflicts with current findings');
   }
  }
 }
 if(r.comparisons!==undefined){
  require(Array.isArray(r.comparisons)&&r.comparisons.length<=4,'Invalid comparisons');
  let total=0;for(const c of r.comparisons){
   require(c&&txt(c.title)&&txt(c.details)&&['illustration','capture'].includes(c.kind)&&(!r.demo||c.kind==='illustration'),'Invalid comparison metadata');
   for(const image of [c.before,c.after]){require(typeof image==='string'&&image.length<=2800000&&/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(image),'Only embedded PNG/JPEG comparisons are allowed');total+=image.length;}
   if(c.kind==='capture')require(txt(c.environment)&&txt(c.provenance),'Capture requires environment and provenance');
  }require(total<=6000000,'Comparison data exceeds local 6 MB limit');
 }
}
