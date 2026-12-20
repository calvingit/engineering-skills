function mountNavigation(main,el) {
  const headings=[...main.querySelectorAll(':scope > h2, :scope > section[id]:not([hidden]) > h2:first-child')];
  if(headings.length){
    const nav=el('nav',undefined,'esk-nav');
    nav.setAttribute('aria-label',document.documentElement.lang==='en'?'Contents':'章节导航');
    const links=headings.map((heading,index)=>{
      const target=heading.parentElement===main?heading:heading.parentElement;
      if(!target.id){
        let id='esk-section-'+index;
        while(document.getElementById(id))id+='-';
        target.id=id;
      }
      const link=el('a',heading.textContent);
      link.href='#'+target.id;
      if(document.URL==='about:srcdoc')link.addEventListener('click',event=>{
        event.preventDefault();
        target.tabIndex=-1;
        target.focus({preventScroll:true});
        target.scrollIntoView();
      });
      nav.append(link);
      return link;
    });
    main.prepend(nav);
    let active;
    function update(){
      const atEnd=scrollY>0 && scrollY+innerHeight>=document.documentElement.scrollHeight-1;
      // Several final anchors may share the same maximum scroll position.
      const selected=atEnd && links.find((link,i)=>link.hash===location.hash && headings[i].getBoundingClientRect().top>=nav.offsetHeight);
      const index=headings.findLastIndex(h=>h.getBoundingClientRect().top<=nav.offsetHeight+24);
      const link=selected || (atEnd?links.at(-1):links[Math.max(0,index)]);
      if(link===active)return;
      active?.removeAttribute('aria-current');
      active=link;
      active.setAttribute('aria-current','location');
      if(active.offsetLeft<nav.scrollLeft || active.offsetLeft+active.offsetWidth>nav.scrollLeft+nav.clientWidth)
        nav.scrollLeft=active.offsetLeft-12;
    }
    window.addEventListener('scroll',update,{passive:true});
    window.addEventListener('resize',update);
    window.addEventListener('hashchange',update);
    update();
  }
}
