function startSession({session,key,editors,restore,refresh,show,output,actions,el,tr}) {
 const {interactive,draft,revision:initialRevision}=session;
 let storage;
 try{
  if(!interactive&&document.URL!=='about:srcdoc')storage=localStorage;
  const raw=interactive?draft:storage?.getItem(key);
  if(!interactive&&!storage)show(tr('noStorage'),true);
  else if(raw!==null){
   if(restore(JSON.parse(raw)))show(tr('restored'));
   else show(tr('invalidDraft'),true);
  }
 }catch(error){
  if(error instanceof SyntaxError)show(tr('invalidDraft'),true);
  else if(error.name==='SecurityError')show(tr('noStorage'),true);
  else throw error;
 }
 if(!interactive&&!storage)return;

 async function post(path,body,leaving=false){
  try{
   const headers={'Content-Type':'application/json'};
   headers['If-Match']='"'+revision+'"';
   return await fetch('./'+path,{method:'POST',headers,
    body,keepalive:leaving,signal:AbortSignal.timeout(15000),redirect:'error'});
  }catch(error){
   if(!['TypeError','TimeoutError','AbortError'].includes(error.name))throw error;
  }
 }
 let timer,revision=initialRevision,sending=false,conflicted=false;
 let pending=Promise.resolve();
 function conflict(){
  conflicted=true;
  clearTimeout(timer);
  send.disabled=true;
  send.textContent=tr('send');
  show(tr('staleDraft'),true);
 }
 function save(leaving=false){
  clearTimeout(timer);
  timer=undefined;
  const data=output.value;
  if(interactive){
   // Serialize this page's saves so each uses its last acknowledged revision.
   pending=pending.then(async()=>{
    if(conflicted)return;
    const response=await post('draft',data,leaving);
    if(response?.status===412)return conflict();
    if(response?.status===204)revision++;
    if(sending||data!==output.value)return;
    if(response?.status===204)show(tr('autosaved'));
    else show(tr('noStorage'),true);
   });
   return;
  }else{
   try{storage.setItem(key,data)}
   catch(error){
    if(!['SecurityError','QuotaExceededError'].includes(error.name))throw error;
    return show(tr('noStorage'),true);
   }
  }
  show(tr('autosaved'));
 }
 for(const editor of editors)editor.addEventListener(editor.tagName==='SELECT'?'change':'input',()=>{
  // The editor's refresh listener has already rebuilt the feedback.
  if(!interactive)return save();
  if(conflicted||sending)return;
  clearTimeout(timer);
  show(tr('saving'));
  timer=setTimeout(save,200);
 });
 if(!interactive)return;
 window.addEventListener('pagehide',()=>{if(timer)save(true)});
 const send=el('button',tr('send'));
 send.id='send';
 actions.append(send);
 send.addEventListener('click',async()=>{
  if(sending||conflicted)return;
  if(refresh()===false)return;
  sending=true;
  for(const control of [send,...editors])control.disabled=true;
  send.textContent=tr('sending');
  show('');
  if(timer)save();
  await pending;
  if(conflicted)return;
  const response=await post('feedback',output.value);
  if(response?.status===204){
   send.textContent=tr('sent');
   show(tr('saved'));
   return;
  }
  if(response?.status===412)return conflict();
  sending=false;
  for(const control of [send,...editors])control.disabled=false;
  send.textContent=tr('retry');
  show((response?tr('httpError',response.status):tr('unknown'))+tr('retryHint'),true);
 });
}
