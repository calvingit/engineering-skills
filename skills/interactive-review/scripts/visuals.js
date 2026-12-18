/* Runs after the base renderer; report data is rendered only as text or validated raster images. */
(()=>{
 if(!r.findings.length){
  $('findings').hidden=true;
  $('progress').hidden=true;
  document.querySelector('nav a[href="#findings"]').remove();
 }
 const embedded=document.URL==='about:srcdoc';
 const sections=el('div');sections.id='visuals';$('behavior').after(sections);
 const section=(id,title,description)=>{const s=el('section');s.id=id;add(s,el('h2',title),el('p',description,'muted'));add(sections,s);const link=el('a',title);link.href='#'+id;document.querySelector('nav').insertBefore(link,document.querySelector('nav a[href="#tour"]'));return s};
 // Only restricted labels reach the Mermaid parser. Other characters use a
 // width-bearing placeholder; the original text is added as DOM text later.
 const label=text=>Array.from(text).slice(0,40).map(c=>/[\p{L}\p{N} .,_-]/u.test(c)?c:'字').join('').trim()||'item';
 // Fit the visible label into Pele's measured geometry. Full values remain in
 // the detail/list controls and in an SVG title, without becoming markup.
 const fitLabel=(text,value,available)=>{
  if(!text)return;
  const parent=text.parentNode,title=document.createElementNS('http://www.w3.org/2000/svg','title');title.textContent=value;parent.appendChild(title);
  const width=available??text.getComputedTextLength();
  text.textContent=value.replace(/[\r\n\t]+/g,' ');
  if(text.getComputedTextLength()<=width)return;
  const chars=Array.from(text.textContent);let lo=0,hi=chars.length;
  while(lo<hi){const mid=Math.ceil((lo+hi)/2);text.textContent=chars.slice(0,mid).join('')+'…';if(text.getComputedTextLength()<=width)lo=mid;else hi=mid-1}
  text.textContent=chars.slice(0,lo).join('')+'…';
 };
 const diagram=(host,source,key,decorate)=>{
  const draw=()=>{
   const focused=host.contains(document.activeElement)?document.activeElement.dataset.nodeId:null;
   const result=pele.render(source,{idPrefix:key+'-',links:false,images:false,autoDirection:key!=='architecture',maxWidth:Math.max(240,host.clientWidth-24)});
   const doc=new DOMParser().parseFromString(result.svg,'image/svg+xml'),svg=document.importNode(doc.documentElement,true);
   if(svg.localName!=='svg')throw Error('Pele returned invalid SVG for '+key);
   svg.setAttribute('aria-label',tr(key+'Diagram'));
   if(key==='architecture')svg.style.maxWidth='none';
   host.replaceChildren(svg);decorate(svg);
   if(focused){const target=[...svg.querySelectorAll('.graph-node')].find(n=>n.dataset.nodeId===focused);target?.focus({preventScroll:true})}
  };
  draw();
  let width=host.clientWidth;
  if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{if(host.clientWidth!==width){width=host.clientWidth;draw()}}).observe(host);
 };
 function graph(a,key,title,description){
  const s=section(key,title,description),wrap=el('div',undefined,'graph-scroll'),list=el('ul',undefined,'graph-list'),detail=el('div',undefined,'graph-detail');
  detail.setAttribute('aria-live','polite');let selected=a.nodes[0].id;
  const ids=new Map(a.nodes.map((n,i)=>[n.id,'n'+i]));
  const lines=['flowchart LR'];
  if(key==='architecture'){
   const layers=[...new Set(a.nodes.map(n=>n.layer))].sort((x,y)=>x-y);
   for(const layer of layers){lines.push('subgraph layer'+layer+'["'+tr('layer',layer)+'"]');for(const n of a.nodes.filter(n=>n.layer===layer))lines.push(ids.get(n.id)+'["'+label(n.title)+'"]');lines.push('end')}
   for(let i=1;i<layers.length;i++)lines.push('layer'+layers[i-1]+' ~~~ layer'+layers[i]);
  }else lines.push(...a.nodes.map(n=>ids.get(n.id)+'["'+label(n.title)+'"]'));
  for(const e of a.edges){lines.push(ids.get(e.from)+(e.change==='removed'?' -.->|"':' -->|"')+label(e.label)+'"| '+ids.get(e.to));add(list,el('li',a.nodes.find(n=>n.id===e.from).title+' → '+a.nodes.find(n=>n.id===e.to).title+' · '+e.label+(e.change?' ('+tr(e.change)+')':'')))}
  add(s,wrap,detail,list);
  diagram(wrap,lines.join('\n'),key,svg=>{
   const groups=[];
   const select=n=>{selected=n.id;for(const g of groups){const active=g.dataset.nodeId===selected;g.classList.toggle('selected',active);g.setAttribute('aria-pressed',String(active))}detail.textContent=n.title+' — '+n.detail};
   for(const n of a.nodes){const g=svg.querySelector('.pele-node[data-id="'+ids.get(n.id)+'"]');if(!g)throw Error('Missing Pele node '+n.id);const text=g.querySelector('.pele-label');if(text)fitLabel(text,n.title,Math.max(0,(g.querySelector('rect')?.getBBox().width??text.getComputedTextLength())-12));g.dataset.nodeId=n.id;g.classList.add('graph-node');g.setAttribute('tabindex','0');g.setAttribute('role','button');g.setAttribute('aria-label',n.title);groups.push(g);g.addEventListener('click',()=>select(n));g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(n)}})}
   const edges=svg.querySelectorAll('.pele-edges .pele-edge'),labels=svg.querySelectorAll('.pele-edge-labels .pele-edge-label');
   a.edges.forEach((e,i)=>{if(edges[i])edges[i].classList.add(e.change??'unchanged');const text=labels[i]?.querySelector('text');if(text)fitLabel(text,e.label,Math.max(0,(labels[i].querySelector('rect')?.getBBox().width??text.getComputedTextLength())))});
   select(a.nodes.find(n=>n.id===selected));
  });
 }
 if(r.architecture)graph(r.architecture,'architecture',tr('architecture'),tr('architectureHint'));
 if(r.flow)graph(r.flow,'flow',tr('flow'),tr('flowHint'));
 if(r.sequence){
  const s=section('sequence',tr('sequence'),tr('sequenceHint'));
  const {participants,messages}=r.sequence,wrap=el('div',undefined,'graph-scroll'),details=el('div',undefined,'sequence-messages');
  const lines=['sequenceDiagram',...participants.map((p,i)=>'participant p'+i+' as '+label(p)),...messages.map(m=>'p'+participants.indexOf(m.from)+'->>p'+participants.indexOf(m.to)+': '+label(m.label))];
  add(s,wrap);diagram(wrap,lines.join('\n'),'sequence',svg=>{
   participants.forEach((p,i)=>svg.querySelectorAll('.pele-node[data-id="p'+i+'"] .pele-label').forEach(t=>fitLabel(t,p,Math.max(0,(t.parentNode.querySelector('rect')?.getBBox().width??t.getComputedTextLength())-12))));
   messages.forEach((m,i)=>{const t=svg.querySelector('.pele-edge-label[data-id="i'+i+'"] text');if(t)fitLabel(t,m.label)});
  });
  messages.forEach((m,i)=>{const from=participants.indexOf(m.from),to=participants.indexOf(m.to),step=el('details',undefined,'message-step '+(from<to?'rightward':'leftward'));const summary=el('summary',(i+1)+'. '+m.from+' → '+m.to+' · '+m.label);add(step,summary,el('p',m.detail));add(details,step)});
  add(s,details);
 }
 if(r.simulation){
  const s=section('simulation',tr('simulation'),tr('simulationHint'));
  const m=r.simulation,wrap=el('div',undefined,'graph-scroll'),track=el('div',undefined,'state-track'),controls=el('div',undefined,'row'),status=el('p'),trace=el('ol',undefined,'event-trace'),reset=el('button',tr('reset')),events=[...new Set(m.transitions.map(t=>t.event))],buttons=new Map(),chips=new Map();let current=m.initial;status.setAttribute('aria-live','polite');
  const ids=new Map(m.states.map((state,i)=>[state.id,'s'+i]));
  const lines=['stateDiagram-v2',...m.states.map(state=>'state "'+label(state.label)+'" as '+ids.get(state.id)),...m.transitions.map(t=>ids.get(t.from)+' --> '+ids.get(t.to)+': '+label(t.event))];
  add(s,wrap);diagram(wrap,lines.join('\n'),'simulation',svg=>{m.states.forEach(state=>{const g=svg.querySelector('.pele-node[data-id="'+ids.get(state.id)+'"]');if(g){g.classList.toggle('current',state.id===current);const t=g.querySelector('.pele-label');if(t)fitLabel(t,state.label,Math.max(0,(g.querySelector('rect')?.getBBox().width??t.getComputedTextLength())-12))}});m.transitions.forEach((t,i)=>{const text=svg.querySelector('.pele-edge-label[data-id="edge'+i+'"] text');if(text)fitLabel(text,t.event,Math.max(0,(text.parentNode.querySelector('rect')?.getBBox().width??text.getComputedTextLength())))})});
  for(const state of m.states){const chip=el('span',state.label,'state-chip');add(track,chip);chips.set(state.id,chip)}
  const update=()=>{for(const [id,chip] of chips){chip.classList.toggle('current',id===current);if(id===current)chip.setAttribute('aria-current','true');else chip.removeAttribute('aria-current');wrap.querySelector('.pele-node[data-id="'+ids.get(id)+'"]')?.classList.toggle('current',id===current)}for(const [event,button] of buttons)button.disabled=!m.transitions.some(t=>t.from===current&&t.event===event);status.textContent=tr('state')+m.states.find(n=>n.id===current).label};
  for(const event of events){const b=el('button',event);b.addEventListener('click',()=>{const t=m.transitions.find(t=>t.from===current&&t.event===event);if(!t)return;current=t.to;add(trace,el('li',event+' → '+m.states.find(n=>n.id===current).label+' · '+t.explanation));while(trace.children.length>50)trace.firstElementChild.remove();update()});buttons.set(event,b);add(controls,b)}reset.addEventListener('click',()=>{current=m.initial;trace.replaceChildren();update()});add(controls,reset);const table=el('details'),rows=el('ul',undefined,'graph-list');for(const t of m.transitions)add(rows,el('li',m.states.find(n=>n.id===t.from).label+' — '+t.event+' → '+m.states.find(n=>n.id===t.to).label+' · '+t.explanation));add(table,el('summary',tr('transitions')),rows);add(s,track,status,controls,trace,table);update();
 }
 if(r.comparisons?.length){
  const s=section('visual-diff',tr('visual'),tr('visualHint'));
  for(const c of r.comparisons){const a=el('article'),stage=el('div',undefined,'compare-stage'),before=el('img'),after=el('img',undefined,'after-image'),line=el('div',undefined,'divider'),range=el('input',undefined,'compare-range'),labels=el('div',undefined,'row compare-labels'),caption=el('p',c.details,'muted');before.src=c.before;before.alt=tr('beforeAlt')+c.title;after.src=c.after;after.alt=tr('afterAlt')+c.title;range.type='range';range.min=0;range.max=100;range.value=50;range.setAttribute('aria-label',tr('split')+c.title);const update=()=>{after.style.clipPath='inset(0 0 0 '+range.value+'%)';line.style.left=range.value+'%'};range.addEventListener('input',update);add(stage,before,after,line);add(labels,el('span',tr('before')),el('span',tr('after')));add(a,el('h3',c.title),el('span',c.kind==='capture'?tr('capture'):tr('illustration'),'tag'),stage,labels,range,caption);if(c.kind==='capture')add(a,el('p',tr('environment')+c.environment),el('p',tr('provenance')+c.provenance));add(s,a);update();const check=()=>{if(!before.complete||!after.complete)return;if(!before.naturalWidth||!after.naturalWidth||before.naturalWidth!==after.naturalWidth||before.naturalHeight!==after.naturalHeight){stage.classList.add('mismatch');range.disabled=true;caption.textContent=c.details+tr('mismatch')}};for(const img of [before,after]){img.addEventListener('load',check);img.addEventListener('error',check)}check()}
 }
 if(r.history){const s=section('history',tr('history'),tr('historyHint'));const rounds=el('ul',undefined,'history-list');for(const h of r.history.rounds)add(rounds,el('li',h.headSha.slice(0,7)+' · '+tr(h.verdict)+' · '+tr('round',h.blockers,h.passed,h.required)+' · '+h.reportId.slice(0,8)));add(rounds,el('li',tr('current')+r.headSha.slice(0,7)+' · '+tr(r.verdict)+' · '+tr('round',r.findings.filter(f=>f.blocking).length,r.evidence.filter(e=>e.required&&e.status==='PASS').length,r.evidence.filter(e=>e.required).length)));add(s,rounds);
  const {feedback,changes,checks}=r.history;
  if(feedback){
   const outcome={request_changes:'requestChanges',request_evidence:'requestEvidence'}[feedback.outcome]??feedback.outcome;
   add(s,el('h3',tr('previousDecision')+' · '+tr(outcome)),el('p',feedback.rationale));
   if(feedback.approvalConflict)add(s,el('p',tr('conflict'),'warn'));
  }
  const decisions=new Map(feedback?.findings.map(f=>[f.findingId,f]));
  const results=new Map(checks?.findings.map(f=>[f.findingId,f]));
  const list=el('ul',undefined,'history-list');
  for(const c of changes){
   const item=el('li',c.id+' · '+tr(c.status)+' · '+c.title);
   const decision=decisions.get(c.id),result=results.get(c.id);
   if(decision)add(item,el('p',[tr('previousDecision'),tr(decision.action),decision.reason].filter(Boolean).join(' · ')));
   if(c.status!=='new')add(item,el('p',[tr('recheck'),tr(result?.status??'unverified'),result?.evidence].filter(Boolean).join(' · ')));
   add(list,item);
  }
  if(!changes.length)add(list,el('li',tr('empty')));
  add(s,list);
 }
 // A parent frame can deny clipboard writes even when the API is present.
 const bindCopy=(button,field)=>{
  const status=el('p',undefined,'muted');
  status.setAttribute('role','status');
  (button===$('select')?$('actions'):button).after(status);
  const clear=()=>{status.textContent='';if(field===$('output'))field.hidden=true};
  button.addEventListener('blur',event=>{if(event.relatedTarget!==field)clear()});
  field.addEventListener('blur',clear);
  button.addEventListener('click',async()=>{
   status.textContent='';
   if(document.featurePolicy?.allowsFeature('clipboard-write')!==false && navigator.clipboard?.writeText){
    try{
     const value=field.value;
     await navigator.clipboard.writeText(value);
     if(field.value===value)status.textContent=tr('copied');
     return;
    }catch(error){
     if(error.name!=='NotAllowedError' && error.name!=='SecurityError')throw error;
    }
   }
   field.hidden=false;
   field.focus();
   field.select();
   status.textContent=tr('selected');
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
   const link=el('a',tr('openSource',tr(s.revision))+s.path+':'+s.start,'source-link');
   link.href=url;link.target='_blank';link.rel='noopener noreferrer';add(host,link);return;
  }
  const field=el('input'),copy=el('button',tr('copySource'));
  field.readOnly=true;field.value=url;field.setAttribute('aria-label',s.path+tr('sourceUrl'));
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
 // Keep anchor offsets and the decision panel clear of the sticky navigation.
 const navigation=$('navigation');
 const measure=()=>document.documentElement.style.setProperty('--nav-height',navigation.offsetHeight+'px');
 measure();
 new ResizeObserver(measure).observe(navigation);
 r.tour.forEach((x,i)=>source(x,$('locations').children[i]));r.findings.forEach(x=>source(x,cards.get(x.id)));
})();
