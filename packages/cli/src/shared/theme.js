function mountTheme(parent,el,tr,domain='spec') {
  const key='engineering-skills.'+domain+'.theme',system=matchMedia('(prefers-color-scheme: dark)');
  const icons={
    system:'M3 4h18v13H3z M12 17v3 M8 20h8',
    light:'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1.5 1.5 M17.5 17.5L19 19 M5 19l1.5-1.5 M17.5 6.5L19 5',
    dark:'M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z'
  };
  let theme='system',unavailable=false;
  try {
    const saved=localStorage.getItem(key);
    if(Object.hasOwn(icons,saved))theme=saved;
  } catch(error) {
    if(error.name!=='SecurityError')throw error;
    unavailable=true;
  }
  const button=el('button',undefined,'esk-theme');
  button.type='button';
  // First click always changes the visible palette, even in system mode.
  const next=()=> {
    const preferred=system.matches?'dark':'light';
    return theme===preferred?'system':theme==='system'?(system.matches?'light':'dark'):preferred;
  };
  function apply(){
    document.documentElement.dataset.theme=theme==='system'?(system.matches?'dark':'light'):theme;
    button.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[theme]+'"/></svg>';
    button.title=tr('theme')+' · '+tr(theme)+' → '+tr(next())+(unavailable?' · '+tr('noThemeStorage'):'');
    button.setAttribute('aria-label',button.title);
  }
  button.addEventListener('click',()=>{
    theme=next();
    try {
      if(theme==='system')localStorage.removeItem(key);
      else localStorage.setItem(key,theme);
    } catch(error) {
      if(!['SecurityError','QuotaExceededError'].includes(error.name))throw error;
      unavailable=true;
    }
    apply();
  });
  system.addEventListener('change',apply);
  apply();
  parent.append(button);
}
