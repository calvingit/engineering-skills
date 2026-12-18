// Keep draft edits separate from the one explicit submission.
(()=>{
 const session=__SESSION__;
 const key='interactive-review.draft.'+r.reportId;
 const status=$('draft-status');
 const editors=[$('outcome'),$('note'),...Array.from(decisions.values()).flatMap(d=>[d.action,d.reason])];
 const show=(message,error=false)=>{
  status.className=error?'warn':'muted';
  status.textContent=message;
 };
 function restore(data){
  if(data?.schemaVersion!==1||data.reportId!==r.reportId||data.repository!==r.repository||
     data.headSha!==r.headSha||data.baseSha!==r.baseSha||data.demo!==!!r.demo||
     ![...$('outcome').options].some(o=>o.value===data.outcome)||typeof data.rationale!=='string'||
     !Array.isArray(data.findings)||data.findings.length!==decisions.size)return false;
  const remaining=new Set(decisions.keys());
  for(const f of data.findings){
   if(!remaining.delete(f?.findingId)||!choices.includes(f.action)||
      typeof f.reason!=='string'||/[\r\n]/.test(f.reason))return false;
  }
  for(const f of data.findings){
   const controls=decisions.get(f.findingId);
   controls.action.value=f.action;
   controls.reason.value=f.reason;
  }
  $('outcome').value=data.outcome;
  $('note').value=data.rationale;
  refresh();
  return true;
 }
 startSession({session,key,editors,restore,refresh,show,output:$('output'),actions:$('actions'),el,tr});
})();
