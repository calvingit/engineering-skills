/* Render validated data as text, diagrams, or embedded raster images. */
(()=>{
 const main=document.querySelector('main');
 const section=(id,title,description)=>{
  const s=el('section');s.id=id;add(s,el('h2',title),el('p',description,'muted'));
  main.append(s);
  return s;
 };
 drawComponents(r,{section,el,add,tr});
 for(const visual of r.visuals??[]){
  const visualSection=(key,title,description)=>{
   if(!visual.relatedFinding)return section('esk-visual-'+visual.id,title,description);
   const panel=el('section');panel.id='esk-visual-'+visual.id;
   add(panel,el('h4',title),el('p',description,'muted'));
   add(cards.get(visual.relatedFinding),panel);return panel;
  };
  drawComponents({[visual.type]:visual.data},{section:visualSection,el,add,tr});
 }
 if(r.history){
  const s=section('history',tr('history'),tr('historyHint')),rounds=el('ul',undefined,'history-list');
  for(const h of r.history.rounds)add(rounds,el('li',h.headSha.slice(0,7)+' · '+tr(h.verdict)+' · '+tr('round',h.blockers,h.passed,h.required)+' · '+h.reportId.slice(0,8)));
  add(rounds,el('li',tr('current')+r.headSha.slice(0,7)+' · '+tr(r.verdict)+' · '+tr('round',r.findings.filter(f=>f.blocking).length,r.evidence.filter(e=>e.required&&e.status==='PASS').length,r.evidence.filter(e=>e.required).length)));add(s,rounds);
  const results=new Map(r.history.checks?.findings.map(f=>[f.findingId,f]));
  if(r.history.changes.length){const list=el('ul',undefined,'history-list');for(const c of r.history.changes){const item=el('li',c.id+' · '+tr(c.status)+' · '+c.title),result=results.get(c.id);if(c.status!=='new')add(item,el('p',[tr('recheck'),tr(result?.status??'unverified'),result?.evidence].filter(Boolean).join(' · ')));add(list,item)}add(s,list)}
 }
 mountTheme(document.body,el,tr,'review');
 mountNavigation(main,el);
})();
