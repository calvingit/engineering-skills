/* Runs after the base renderer; report data is rendered only as text or validated raster images. */
(()=>{
 const embedded=document.URL==='about:srcdoc';
 const sections=el('div');sections.id='visuals';$('behavior').after(sections);
 const section=(id,title,description)=>{const s=el('section');s.id=id;add(s,el('h2',title),el('p',description,'muted'));add(sections,s);const link=el('a',title);link.href='#'+id;document.querySelector('nav').insertBefore(link,document.querySelector('nav a[href="#tour"]'));return s};
 const sv=(tag,attrs={})=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n};
 if(r.architecture){
  const s=section('architecture','Architecture','Inferred structure, not execution evidence. Select a component to inspect its role.');
  const a=r.architecture, counts=[0,0,0,0], positions=new Map();
  for(const n of a.nodes){positions.set(n.id,{x:20+n.layer*205,y:48+counts[n.layer]++*88})}
  const width=40+(Math.max(...a.nodes.map(n=>n.layer))+1)*205,height=64+Math.max(...counts)*88;
  const wrap=el('div',undefined,'graph-scroll'), svg=sv('svg',{viewBox:'0 0 '+width+' '+height,role:'group','aria-label':'Architecture components and dependencies'});
  const defs=sv('defs');for(const [name,color] of [['unchanged','var(--muted)'],['added','var(--ok)'],['removed','var(--bad)']]){const m=sv('marker',{id:'arrow-'+name,viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:6,markerHeight:6,orient:'auto-start-reverse'});add(m,sv('path',{d:'M 0 0 L 10 5 L 0 10 z',fill:color}));add(defs,m)}add(svg,defs);
  const list=el('ul',undefined,'graph-list');for(const e of a.edges){const f=positions.get(e.from),t=positions.get(e.to),same=f.x===t.x,forward=t.x>f.x;
   const x1=same?f.x+85:f.x+(forward?170:0),x2=same?t.x+85:t.x+(forward?0:170),y1=same?f.y+(t.y>f.y?54:0):f.y+27,y2=same?t.y+(t.y>f.y?0:54):t.y+27;
   const route=Math.abs(f.x-t.x)>205?'M '+(f.x+85)+' '+f.y+' L '+(f.x+85)+' 16 L '+(t.x+85)+' 16 L '+(t.x+85)+' '+t.y:'M '+x1+' '+y1+' L '+x2+' '+y2;
   const edge=sv('path',{d:route,class:'graph-edge '+e.change,'marker-end':'url(#arrow-'+e.change+')'});add(svg,edge);add(list,el('li',a.nodes.find(n=>n.id===e.from).title+' → '+a.nodes.find(n=>n.id===e.to).title+' · '+e.label+' ('+e.change+')'));
  }
  const detail=el('div',undefined,'graph-detail');detail.setAttribute('aria-live','polite');const groups=[];
  for(const n of a.nodes){const {x,y}=positions.get(n.id),g=sv('g',{class:'graph-node',tabindex:0,role:'button','aria-label':n.title,'aria-pressed':'false'}),t=sv('text',{x:x+85,y:y+31,'text-anchor':'middle'});t.textContent=n.title.length>24?n.title.slice(0,23)+'…':n.title;add(g,sv('rect',{x,y,width:170,height:54,rx:6}),t);add(svg,g);groups.push(g);const select=()=>{for(const other of groups){other.classList.toggle('selected',other===g);other.setAttribute('aria-pressed',String(other===g))}detail.textContent=n.title+' — '+n.detail};g.addEventListener('click',select);g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select()}})}
  add(wrap,svg);add(s,wrap,detail,list);groups[0].dispatchEvent(new Event('click'));
 }
 if(r.simulation){
  const s=section('simulation','State model','Illustrative behavior simulation. This does not execute the reviewed implementation.');
  const m=r.simulation,track=el('div',undefined,'state-track'),controls=el('div',undefined,'row'),status=el('p'),trace=el('ol',undefined,'event-trace'),reset=el('button','Reset'),events=[...new Set(m.transitions.map(t=>t.event))],buttons=new Map(),chips=new Map();let current=m.initial;status.setAttribute('aria-live','polite');
  for(const state of m.states){const chip=el('span',state.label,'state-chip');add(track,chip);chips.set(state.id,chip)}
  const update=()=>{for(const [id,chip] of chips){chip.classList.toggle('current',id===current);if(id===current)chip.setAttribute('aria-current','true');else chip.removeAttribute('aria-current')}for(const [event,button] of buttons)button.disabled=!m.transitions.some(t=>t.from===current&&t.event===event);status.textContent='Current state: '+m.states.find(n=>n.id===current).label};
  for(const event of events){const b=el('button',event);b.addEventListener('click',()=>{const t=m.transitions.find(t=>t.from===current&&t.event===event);if(!t)return;current=t.to;add(trace,el('li',event+' → '+m.states.find(n=>n.id===current).label+' · '+t.explanation));while(trace.children.length>50)trace.firstElementChild.remove();update()});buttons.set(event,b);add(controls,b)}reset.addEventListener('click',()=>{current=m.initial;trace.replaceChildren();update()});add(controls,reset);const table=el('details'),rows=el('ul',undefined,'graph-list');for(const t of m.transitions)add(rows,el('li',m.states.find(n=>n.id===t.from).label+' — '+t.event+' → '+m.states.find(n=>n.id===t.to).label+' · '+t.explanation));add(table,el('summary','All modeled transitions'),rows);add(s,track,status,controls,trace,table);update();
 }
 if(r.comparisons?.length){
  const s=section('visual-diff','Visual diff','Compare matching viewports. Illustrations are not evidence; captures retain their reported provenance.');
  for(const c of r.comparisons){const a=el('article'),stage=el('div',undefined,'compare-stage'),before=el('img'),after=el('img',undefined,'after-image'),line=el('div',undefined,'divider'),range=el('input',undefined,'compare-range'),labels=el('div',undefined,'row compare-labels'),caption=el('p',c.details,'muted');before.src=c.before;before.alt='Before: '+c.title;after.src=c.after;after.alt='After: '+c.title;range.type='range';range.min=0;range.max=100;range.value=50;range.setAttribute('aria-label','Before / after split: '+c.title);const update=()=>{after.style.clipPath='inset(0 0 0 '+range.value+'%)';line.style.left=range.value+'%'};range.addEventListener('input',update);add(stage,before,after,line);add(labels,el('span','Before'),el('span','After'));add(a,el('h3',c.title),el('span',c.kind==='capture'?'Reported capture':'Illustration','tag'),stage,labels,range,caption);if(c.kind==='capture')add(a,el('p','Environment: '+c.environment),el('p','Provenance: '+c.provenance));add(s,a);update();const check=()=>{if(!before.complete||!after.complete)return;if(!before.naturalWidth||!after.naturalWidth||before.naturalWidth!==after.naturalWidth||before.naturalHeight!==after.naturalHeight){stage.classList.add('mismatch');range.disabled=true;caption.textContent=c.details+' — Images failed to load or have unequal dimensions; split comparison disabled.'}};for(const img of [before,after]){img.addEventListener('load',check);img.addEventListener('error',check)}check()}
 }
 if(r.history){const s=section('history','Review history','Reports are compared by stable finding ID. An absent finding is not proof that it was resolved.');const rounds=el('ul',undefined,'history-list');for(const h of r.history.rounds)add(rounds,el('li',h.headSha.slice(0,7)+' · '+h.verdict+' · '+h.blockers+' blockers · '+h.passed+'/'+h.required+' required checks passed · '+h.reportId.slice(0,8)));add(rounds,el('li','Current · '+r.headSha.slice(0,7)+' · '+r.verdict+' · '+r.findings.filter(f=>f.blocking).length+' blockers · '+r.evidence.filter(e=>e.required&&e.status==='PASS').length+'/'+r.evidence.filter(e=>e.required).length+' required checks passed'));add(s,rounds);const list=el('ul',undefined,'history-list');for(const c of r.history.changes)add(list,el('li',c.id+' · '+c.status.replaceAll('_',' ')+' · '+c.title));if(!r.history.changes.length)add(list,el('li','No findings in either compared report.'));add(s,list)}
 // A parent frame can deny clipboard writes even when the API is present.
 const bindCopy=(button,field)=>{
  const status=el('p',undefined,'muted');
  status.setAttribute('role','status');
  button.after(status);
  const clear=()=>{status.textContent=''};
  button.addEventListener('blur',clear);
  field.addEventListener('blur',clear);
  button.addEventListener('click',async()=>{
   status.textContent='';
   if(document.featurePolicy?.allowsFeature('clipboard-write')!==false && navigator.clipboard?.writeText){
    try{
     const value=field.value;
     await navigator.clipboard.writeText(value);
     if(field.value===value)status.textContent='Copied to clipboard.';
     return;
    }catch(error){
     if(error.name!=='NotAllowedError' && error.name!=='SecurityError')throw error;
    }
   }
   field.focus();
   field.select();
   status.textContent='Text selected. Press ⌘C or Ctrl+C to copy.';
  });
 };
 bindCopy($('select'),$('output'));
 const source=(x,host)=>{
  if(!x.source||r.demo)return;
  const s=x.source,sha=s.revision==='base'?r.baseSha:r.headSha;
  const path=s.path.split('/').map(encodeURIComponent).join('/');
  const lines='#L'+s.start+(s.end&&s.end!==s.start?'-L'+s.end:'');
  const url='https://github.com/'+r.repository.split('/').map(encodeURIComponent).join('/')+'/blob/'+sha+'/'+path+lines;
  if(!embedded){
   const link=el('a','Open '+s.revision+' source · '+s.path+':'+s.start,'source-link');
   link.href=url;link.target='_blank';link.rel='noopener noreferrer';add(host,link);return;
  }
  const field=el('input'),copy=el('button','Copy source URL');
  field.readOnly=true;field.value=url;field.setAttribute('aria-label',s.path+' source URL');
  add(host,field,copy);
  bindCopy(copy,field);
 };
 if(embedded){
  // Fragment URLs in srcdoc resolve against the host. Keep navigation in this document.
  for(const link of document.querySelectorAll('nav a[href^="#"]')){
   const target=$(link.hash.slice(1)),button=el('button',link.textContent);
   target.tabIndex=-1;
   button.addEventListener('click',()=>{
    if(target.id==='decision')target.scrollTop=0;
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'start'});
   });
   link.replaceWith(button);
  }
 }
 r.tour.forEach((x,i)=>source(x,$('locations').children[i]));r.findings.forEach(x=>source(x,cards.get(x.id)));
 const draft=el('details',undefined,'draft-tools'),input=el('textarea'),restore=el('button','Restore feedback'),download=el('button','Download JSON'),msg=el('p');input.setAttribute('aria-label','Paste saved feedback JSON');input.placeholder='Paste feedback for this exact report';msg.setAttribute('role','status');
 input.addEventListener('input',()=>{msg.textContent=''});
 restore.addEventListener('click',()=>{
  const reject=reason=>{msg.textContent='Restore rejected: '+reason};
  let d;
  try{d=JSON.parse(input.value)}
  catch(error){
   if(!(error instanceof SyntaxError))throw error;
   return reject('Invalid JSON. Paste the complete feedback JSON.');
  }
  if(!d||typeof d!=='object'||Array.isArray(d))return reject('Expected a feedback object.');
  if(d.schemaVersion!==2)return reject('Unsupported feedback version. Expected version 2.');
  if(d.reportId!==r.reportId||d.repository!==r.repository||d.headSha!==r.headSha||
     d.baseSha!==r.baseSha||d.demo!==!!r.demo)return reject('Feedback belongs to another report or revision.');
  if(![...$('outcome').options].some(o=>o.value===d.outcome)||typeof d.rationale!=='string'||
     !Array.isArray(d.findings)||d.findings.length!==decisions.size)return reject('Invalid or incomplete feedback.');

  // Check every row before changing controls. Single-line reason inputs strip newlines.
  const seen=new Set();
  for(const f of d.findings){
   if(!f||!decisions.has(f.findingId)||seen.has(f.findingId)||!choices.includes(f.action)||
      typeof f.reason!=='string'||/[\r\n]/.test(f.reason))return reject('Invalid or duplicate finding.');
   seen.add(f.findingId);
  }
  for(const f of d.findings){
   const controls=decisions.get(f.findingId);
   controls.action.value=f.action;
   controls.reason.value=f.reason;
  }
  $('outcome').value=d.outcome;
  $('note').value=d.rationale;
  $('filter').value='all';
  refresh();
  msg.textContent='Draft restored. Approval conflicts were recalculated.';
 });
 download.addEventListener('click',()=>{const url=URL.createObjectURL(new Blob([$('output').value],{type:'application/json'})),link=el('a');link.href=url;link.download='review-feedback.json';add(document.body,link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);msg.textContent='Download requested. If blocked by the host, select and copy the feedback instead.'});
 add(draft,el('summary',embedded?'Restore draft':'Restore / export draft'),el('p','No automatic storage. Feedback is bound to the exact report, not just its commit.','muted'),input,restore);
 if(!embedded)add(draft,download);
 add(draft,msg);add($('decision'),draft);
})();
