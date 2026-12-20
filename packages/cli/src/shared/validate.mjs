const id=s=>typeof s==='string'&&/^[A-Za-z0-9_-]+$/.test(s);
const txt=s=>typeof s==='string'&&!!s.trim();
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const unique=a=>new Set(a).size===a.length;
const require=(condition,message)=>{if(!condition)throw Error(message)};
function validateData(r){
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
 if(r.comparisons!==undefined){
  require(Array.isArray(r.comparisons)&&r.comparisons.length<=4,'Invalid comparisons');
  let total=0;for(const c of r.comparisons){
   require(c&&txt(c.title)&&txt(c.details)&&['illustration','capture'].includes(c.kind)&&(!r.demo||c.kind==='illustration'),'Invalid comparison metadata');
   for(const image of [c.before,c.after]){require(typeof image==='string'&&image.length<=2800000&&/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(image),'Only embedded PNG/JPEG comparisons are allowed');total+=image.length;}
   if(c.kind==='capture')require(txt(c.environment)&&txt(c.provenance),'Capture requires environment and provenance');
  }
  return total;
 }
 return 0;
}

export function validateComponents(r){
 let bytes=validateData(r);
 if(r.visuals!==undefined){
  require(Array.isArray(r.visuals)&&r.visuals.length<=100,'Invalid visuals');
  const ids=new Set();
  for(const visual of r.visuals){
   require(visual&&id(visual.id)&&!ids.has(visual.id),'Invalid or duplicate visual id');
   ids.add(visual.id);
   const {type,data,relatedFinding}=visual;
   require(['simulation','sequence','flow','architecture','comparisons'].includes(type)&&data!==undefined,'Invalid visual type or data');
   if(relatedFinding!==undefined)
    require(Array.isArray(r.findings)&&r.findings.some(f=>f.id===relatedFinding),'Unknown related finding');
   bytes+=validateData({[type]:data,demo:r.demo});
   if(type==='comparisons')require(data.length>0,'Empty visual comparisons');
  }
 }
 require(bytes<=6000000,'Comparison data exceeds local 6 MB limit');
}
