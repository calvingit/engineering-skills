(()=>{
 const main=document.querySelector('main');
 const section=(id,title,description)=>{
  const s=el('section');s.id=id;add(s,el('h2',title));
  if(description)add(s,el('p',description,'muted'));
  main.append(s);
  return s;
 };
 mountTheme(document.body,el,tr,'review');
 if(r.demos?.length){
  let standalone;
  mountDemos(r.demos,demo=>{
   if(demo.relatedFinding)return cards.get(demo.relatedFinding);
   if(!standalone)standalone=section('demos',tr('demos'),tr('demoHint'));
   return standalone;
  },tr);
 }
 if(r.history){
  const s=section('history',tr('history'),tr('historyHint')),rounds=el('ul',undefined,'history-list');
  for(const h of r.history.rounds)add(rounds,el('li',h.headSha.slice(0,7)+' · '+tr(h.verdict)+' · '+tr('round',h.blockers,h.passed,h.required)+' · '+h.reportId.slice(0,8)));
  add(rounds,el('li',tr('current')+r.headSha.slice(0,7)+' · '+tr(r.verdict)+' · '+tr('round',r.findings.filter(f=>f.blocking).length,r.evidence.filter(e=>e.required&&e.status==='PASS').length,r.evidence.filter(e=>e.required).length)));add(s,rounds);
  const results=new Map(r.history.checks?.findings.map(f=>[f.findingId,f]));
  if(r.history.changes.length){const list=el('ul',undefined,'history-list');for(const c of r.history.changes){const item=el('li',c.id+' · '+tr(c.status)+' · '+c.title),result=results.get(c.id);if(c.status!=='new')add(item,el('p',[tr('recheck'),tr(result?.status??'unverified'),result?.evidence].filter(Boolean).join(' · ')));add(list,item)}add(s,list)}
 }
 mountNavigation(main,el);
})();
