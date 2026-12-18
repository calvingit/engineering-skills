function mountTheme(parent,el,tr) {
  const key='engineering-skills.spec.theme',system=matchMedia('(prefers-color-scheme: dark)');
  let theme='system';
  let unavailable=false;
  try {
    const saved=localStorage.getItem(key);
    if (['light','dark'].includes(saved))theme=saved;
  } catch(error) {
    if(error.name!=='SecurityError')throw error;
    unavailable=true;
  }
  const apply=()=>{document.documentElement.dataset.theme=theme==='system'?(system.matches?'dark':'light'):theme};
  apply();
  system.addEventListener('change',apply);
  const picker=el('fieldset',undefined,'esk-theme');
  picker.setAttribute('aria-label',tr('theme'));
  picker.append(el('legend',tr('theme')));
  const status=el('span',unavailable?tr('noThemeStorage'):'','esk-muted');
  status.role='status';
  for(const value of ['light','dark','system']) {
    const label=el('label'),input=el('input');
    input.type='radio';
    input.name='esk-theme';
    input.value=value;
    input.checked=theme===value;
    input.setAttribute('aria-label',tr(value));
    label.append(input,el('span',tr(value)));
    picker.append(label);
  }
  picker.addEventListener('change',event=>{
    theme=event.target.value;
    apply();
    try {
      if(theme==='system')localStorage.removeItem(key);
      else localStorage.setItem(key,theme);
      status.textContent='';
    } catch(error) {
      if(!['SecurityError','QuotaExceededError'].includes(error.name))throw error;
      status.textContent=tr('noThemeStorage');
    }
  });
  picker.append(status);
  parent.append(picker);
}
