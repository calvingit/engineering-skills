function mountSpec({components,messages}) {
  const tr=(key,...args)=>messages[key].replace(/\{(\d+)\}/g,(_,index)=>args[index]);
  const el=(tag,text,style)=>{
    const node=document.createElement(tag);
    if(text!==undefined)node.textContent=text;
    if(style)node.className=style;
    return node;
  };
  const add=(parent,...nodes)=>parent.append(...nodes);
  const main=document.querySelector('main')??document.body;
  mountNavigation(main,el);
  function draw(data,host) {
    host.classList.add('esk-visuals');
    const section=(key,title,hint)=>{
      const panel=el('section');
      panel.append(el('h2',title),el('p',hint));
      host.append(panel);
      return panel;
    };
    drawComponents(data,{section,el,add,tr});
  }
  if(Object.keys(components).some(key=>key!=='visuals')){
    const host=el('div');
    main.append(host);
    draw(components,host);
  }
  for(const visual of components.visuals??[]){
    draw({[visual.type]:visual.data},document.querySelector('[data-esk-visual="'+visual.id+'"]'));
  }
  mountTheme(main,el,tr);
}
