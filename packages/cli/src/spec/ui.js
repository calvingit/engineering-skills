function mountSpec({payload,session,components,messages}) {
  const {documentId,ids,questions,meta}=payload;
  const tr=(key,...args)=>messages[key].replace(/\{(\d+)\}/g,(_,index)=>args[index]);
  const el=(tag,text,style)=>{
    const node=document.createElement(tag);
    if(text!==undefined)node.textContent=text;
    if(style)node.className=style;
    return node;
  };
  const add=(parent,...nodes)=>parent.append(...nodes);
  const main=document.querySelector('main')??document.body;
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
    const action=select(id+' 决策',{undecided:'待评审',agree:'同意',revise:'需要修改',discuss:'需要讨论'});
    const comment=noteField(id+' 意见');
    group.append(el('summary',id+' 评审'),action,comment);
    document.getElementById(id).append(group);
    return {id,action,comment};
  });
  const groups=[...document.querySelectorAll('[data-question]')];
  const questionIds=Object.keys(questions);
  const invalidQuestions=()=>{
    const error=el('p','问题或选项与规格不一致，已停止评审。请重新检查规格。','esk-feedback');
    error.role='alert';
    main.append(error);
  };
  if(groups.length!==questionIds.length || groups.some((group,index)=>
    !group.matches('section') || group.dataset.question!==questionIds[index]))return invalidQuestions();
  const answers=[];
  for(const group of groups){
    const id=group.dataset.question;
    const choices=questions[id];
    const labels=[...group.querySelectorAll('[data-choice]')];
    const byValue=new Map(labels.map(label=>[label.dataset.choice,label.textContent.trim()]));
    if(labels.length!==choices.length || choices.some(choice=>!byValue.get(choice)))return invalidQuestions();
    const field=select(id+' 选择',{'':'请选择'});
    for(const choice of choices)field.add(new Option(byValue.get(choice),choice));
    field.value='';
    field.className='esk-choice';
    group.append(field);
    answers.push({id,field});
  }
  const panel=el('section',undefined,'esk-feedback');
  const progress=el('p'),status=el('p'),actions=el('div'),output=noteField('反馈 JSON');
  status.role='status';
  output.readOnly=true;
  output.hidden=true;
  const note=noteField('整体意见');
  const outcome=select('评审结论',{feedback:'仅反馈意见',request_changes:'请修改后再评审',confirm:'确认可供实施'});
  const copy=el('button','复制反馈');
  actions.append(copy);
  panel.append(el('h2','规格评审'),progress,note,outcome,actions,status,output);
  main.append(panel);
  const show=message=>{status.textContent=message};
  function refresh(){
    const rows=items.map(({id,action,comment})=>({id,action:action.value,comment:comment.value}));
    const replies=answers.map(({id,field})=>({id,choice:field.value}));
    const pending=rows.filter(row=>['revise','discuss'].includes(row.action));
    progress.textContent='已评审 '+rows.filter(row=>row.action!=='undecided').length+' / '+rows.length+' 项，待处理 '+pending.length+' 项';
    if(outcome.value==='confirm' && (pending.length || replies.some(reply=>!reply.choice))){
      outcome.value='feedback';
      outcome.options[0].text='仅反馈意见（还有待处理项或未回答的问题）';
    } else outcome.options[0].text='仅反馈意见';
    output.value=JSON.stringify({schemaVersion:1,documentId,meta,outcome:outcome.value,note:note.value,items:rows,answers:replies});
  }
  function restore(data){
    const valid=(field,value)=>[...field.options].some(option=>option.value===value);
    if(data?.schemaVersion!==1 || data.documentId!==documentId || !valid(outcome,data.outcome) ||
      typeof data.note!=='string' || !Array.isArray(data.items) || data.items.length!==items.length ||
      !Array.isArray(data.answers) || data.answers.length!==answers.length ||
      items.some(({id,action},index)=>data.items[index]?.id!==id || !valid(action,data.items[index].action) || typeof data.items[index].comment!=='string') ||
      answers.some(({id,field},index)=>data.answers[index]?.id!==id || !valid(field,data.answers[index].choice)))return false;
    items.forEach(({action,comment},index)=>{
      action.value=data.items[index].action;
      comment.value=data.items[index].comment;
      if(action.value!=='undecided'||comment.value)action.parentElement.open=true;
    });
    answers.forEach(({field},index)=>{field.value=data.answers[index].choice});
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
        show('已复制反馈');
        return;
      }
    }catch(error){if(error.name!=='NotAllowedError' && error.name!=='SecurityError')throw error}
    output.hidden=false;
    output.select();
    show('请手动复制选中的反馈');
  };
  const editors=[note,outcome,...items.flatMap(item=>[item.action,item.comment]),...answers.map(answer=>answer.field)];
  for(const editor of editors)editor.addEventListener(editor.tagName==='SELECT'?'change':'input',refresh);
  refresh();
  startSession({session,key:'esk.spec.'+documentId,editors,restore,refresh,show,output,actions,el,tr});
}
