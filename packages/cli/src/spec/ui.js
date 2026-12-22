function mountSpec({demos,messages}) {
  const tr=(key,...args)=>messages[key].replace(/\{(\d+)\}/g,(_,index)=>args[index]);
  const el=(tag,text,style)=>{
    const node=document.createElement(tag);
    if(text!==undefined)node.textContent=text;
    if(style)node.className=style;
    return node;
  };
  const main=document.querySelector('main')??document.body;
  mountNavigation(main,el);
  mountTheme(main,el,tr);
  if(demos?.length){
    mountDemos(demos,demo=>document.querySelector('[data-esk-demo="'+demo.id+'"]'),tr);
  }
}
