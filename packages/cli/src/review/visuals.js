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
 drawComponents(r,{section,el,add,tr});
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
