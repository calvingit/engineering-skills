function mountSpec({payload,session,components,messages}) {
  const {documentId,ids,questions,meta,schemaVersion,locale}=payload;
  const tr=(key,...args)=>messages[key].replace(/\{(\d+)\}/g,(_,index)=>args[index]);
  const el=(tag,text,style)=>{
    const node=document.createElement(tag);
    if(text!==undefined)node.textContent=text;
    if(style)node.className=style;
    return node;
  };
  const add=(parent,...nodes)=>parent.append(...nodes);
  const main=document.querySelector('main')??document.body;
  mountTheme(document.querySelector('header')??main,el,tr);
  if(Object.keys(components).length){
    const visuals=el('div',undefined,'esk-visuals');
    main.append(visuals);
    const section=(key,title,hint)=>{
      const panel=el('section');
      panel.append(el('h2',title),el('p',hint));
      visuals.append(panel);
      return panel;
    };
    drawComponents(components,{section,el,add,tr});
  }
  function select(label,values){
    const field=el('select');
    field.setAttribute('aria-label',label);
    for(const [value,text] of Object.entries(values))field.add(new Option(text,value));
    return field;
  }
  function noteField(label){
    const field=el('textarea');
    field.rows=2;
    field.placeholder=label;
    field.setAttribute('aria-label',label);
    return field;
  }
  const items=ids.map(id=>{
    const group=el('details',undefined,'esk-feedback');
    const action=select(tr('specAction',id),{undecided:tr('pending'),agree:tr('agree'),revise:tr('revise'),discuss:tr('discuss')});
    const comment=noteField(tr('specComment',id));
    group.append(el('summary',tr('specItem',id)),action,comment);
    document.getElementById(id).append(group);
    return {id,action,comment};
  });
  const groups=[...document.querySelectorAll('[data-question]')];
  const questionIds=Object.keys(questions);
  const invalidQuestions=()=>{
    const error=el('p',tr('invalidQuestions'),'esk-feedback');
    error.role='alert';
    main.append(error);
  };
  if(groups.length!==questionIds.length || groups.some((group,index)=>
    !group.matches('section') || group.dataset.question!==questionIds[index]))return invalidQuestions();
  const answers=[];
  for(const group of groups){
    const id=group.dataset.question;
    const question=questions[id],choices=question.choices;
    const labels=[...group.querySelectorAll('[data-choice]')];
    const byValue=new Map(labels.map(label=>[label.dataset.choice,label.textContent.trim()]));
    if(labels.length!==choices.length || choices.some(choice=>!byValue.get(choice)))return invalidQuestions();
    const field=question.type==='text'?noteField(tr('questionText',id)):select(tr('questionChoice',id),{'':tr('choose')});
    if(question.type==='choice')for(const choice of choices)field.add(new Option(byValue.get(choice),choice));
    field.value='';
    field.className=question.type==='text'?'esk-text':'esk-choice';
    field.setAttribute('aria-describedby','esk-question-'+id);
    const hint=el('p',tr(question.required?'requiredQuestion':'optionalQuestion'),'esk-muted');
    hint.id='esk-question-'+id;
    group.append(hint,field);
    answers.push({id,field,...question});
  }
  const panel=el('section',undefined,'esk-feedback');
  const progress=el('p'),status=el('p'),actions=el('div'),output=noteField(tr('feedback'));
  progress.setAttribute('aria-live','polite');
  status.role='status';
  output.readOnly=true;
  output.hidden=true;
  const note=noteField(tr('overallNote'));
  const outcome=select(tr('specOutcome'),{feedback:tr('feedbackOnly'),request_changes:tr('reviseFirst'),confirm:tr('confirmSpec')});
  const copy=el('button',tr('copy'));
  actions.append(copy);
  const warning=el('p',undefined,'esk-warning');
  warning.role='status';
  panel.append(el('h2',tr('specReview')),progress,el('p',tr('specHint'),'esk-muted'),note,outcome,warning,actions,status,output);
  if(main.tagName==='MAIN') {
    const content=el('div',undefined,'esk-content');
    content.append(...main.childNodes);
    main.classList.add('esk-layout');
    const sidebar=el('aside',undefined,'esk-sidebar');
    sidebar.append(panel);
    main.append(content,sidebar);
  } else main.append(panel);
  const show=(message,error=false)=>{status.textContent=message;status.className=error?'esk-warning':'esk-muted'};
  const answered=answer=>answer.type==='text'?!!answer.field.value.trim():!!answer.field.value;
  function refresh(){
    const rows=items.map(({id,action,comment})=>({id,action:action.value,comment:comment.value}));
    const replies=answers.map(({id,field,type})=>schemaVersion===1?{id,choice:field.value}:
      type==='text'?{id,type,text:field.value}:{id,type,choice:field.value});
    const pending=rows.filter(row=>['revise','discuss'].includes(row.action));
    const required=answers.filter(answer=>answer.required);
    progress.textContent=tr('specProgress',rows.filter(row=>row.action!=='undecided').length,rows.length,pending.length,required.filter(answered).length,required.length);
    if(outcome.value==='confirm' && (pending.length || required.some(answer=>!answered(answer)))){
      outcome.value='feedback';
      warning.textContent=tr('specConflict');
    } else warning.textContent='';
    output.value=JSON.stringify({schemaVersion,documentId,...(schemaVersion===2?{locale}:{}),meta,outcome:outcome.value,note:note.value,items:rows,answers:replies});
  }
  function restore(data){
    const valid=(field,value)=>[...field.options].some(option=>option.value===value);
    if(data?.schemaVersion!==schemaVersion || data.documentId!==documentId || (schemaVersion===2 && data.locale!==locale) || !valid(outcome,data.outcome) ||
      typeof data.note!=='string' || !Array.isArray(data.items) || data.items.length!==items.length ||
      !Array.isArray(data.answers) || data.answers.length!==answers.length ||
      items.some(({id,action},index)=>data.items[index]?.id!==id || !valid(action,data.items[index].action) || typeof data.items[index].comment!=='string') ||
      answers.some(({id,field,type},index)=>{
        const answer=data.answers[index];
        return answer?.id!==id || (schemaVersion===2 && answer.type!==type) ||
          (type==='text'?typeof answer.text!=='string' || answer.choice!==undefined:!valid(field,answer.choice) || answer.text!==undefined);
      }))return false;
    items.forEach(({action,comment},index)=>{
      action.value=data.items[index].action;
      comment.value=data.items[index].comment;
      if(action.value!=='undecided'||comment.value)action.parentElement.open=true;
    });
    answers.forEach(({field,type},index)=>{field.value=type==='text'?data.answers[index].text:data.answers[index].choice});
    note.value=data.note;
    outcome.value=data.outcome;
    refresh();
    return true;
  }
  copy.onclick=async()=>{
    refresh();
    try{
      if(navigator.clipboard){
        await navigator.clipboard.writeText(output.value);
        show(tr('copied'));
        return;
      }
    }catch(error){if(error.name!=='NotAllowedError' && error.name!=='SecurityError')throw error}
    output.hidden=false;
    output.select();
    show(tr('selected'));
  };
  const editors=[note,outcome,...items.flatMap(item=>[item.action,item.comment]),...answers.map(answer=>answer.field)];
  for(const editor of editors)editor.addEventListener(editor.tagName==='SELECT'?'change':'input',refresh);
  refresh();
  startSession({session,key:'esk.spec.'+documentId,editors,restore,refresh,show,output,actions,el,tr});
}
