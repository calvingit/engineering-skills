## UI/UX 演示 {#prototype}

原来「未读」固定排在最后。点击下排任一非首位的筛选项将其置顶，再对比保存成功和被明确拒绝后的顺序。

```esk-demo id=save-order title="调整筛选项顺序与保存结果" height=210
<style>
  .row{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
  .bar{padding:8px 0;border-bottom:1px solid var(--line)}
  .bar small{width:4.5rem;color:var(--muted)}
  button,.tab{font:inherit;color:var(--fg);border:1px solid var(--line);padding:5px 12px;border-radius:8px;background:var(--bg)}
  .tab,#preview button{border-radius:999px}
  .tab{background:var(--panel);border-color:transparent;color:var(--muted)}
  button{cursor:pointer}
  button:enabled:hover,button:focus-visible{border-color:var(--accent);outline:2px solid var(--accent);outline-offset:1px}
  button:disabled{opacity:.5;cursor:default}
  #preview button:first-child{color:var(--accent);border-color:currentColor;font-weight:600;opacity:1}
  #save{background:var(--accent);border-color:var(--accent);color:#fff}
  #reset{border-color:transparent;margin-left:auto;color:var(--muted)}
  #status{margin:10px 0;min-height:1.5em;font-size:13px;color:var(--muted)}
  #status.error{color:var(--bad)}
  @media(max-width:460px){.bar small{width:100%}}
</style>
<div class="row bar"><small>变更前</small><span class="tab">全部</span><span class="tab">待回复</span><span class="tab">未读</span></div>
<div class="row bar"><small>变更后</small><div class="row" id="preview" role="group" aria-label="选择置顶项"></div></div>
<p role="status" id="status"></p>
<div class="row">
  <button id="save" type="button">保存成功</button>
  <button id="reject" type="button">明确拒绝</button>
  <button id="reset" type="button">重置</button>
</div>
<script>
  const initial=['全部','待回复','未读'];
  const preview=document.getElementById('preview'), notice=document.getElementById('status');
  const save=document.getElementById('save'), reject=document.getElementById('reject');
  let saved=initial, current=saved;
  function show(message,error=false){
    preview.replaceChildren();
    current.forEach((name,index)=>{
      const button=document.createElement('button');
      button.type='button';
      button.textContent=name;
      button.disabled=index===0;
      button.addEventListener('click',()=>{
        current=[name,...current.filter(item=>item!==name)];
        show(current.every((item,i)=>saved[i]===item)?'顺序与上次保存一致。':'「'+name+'」已置顶，尚未保存。');
      });
      preview.append(button);
    });
    notice.textContent=message;
    notice.classList.toggle('error',error);
    save.disabled=reject.disabled=current.every((item,i)=>saved[i]===item);
  }
  save.onclick=()=>{saved=current;show('已保存。重新进入列表时，「'+saved[0]+'」仍在首位。');};
  reject.onclick=()=>{current=saved;show('保存失败，已恢复上次保存的顺序。',true);};
  function reset(){saved=current=initial;show('当前「全部」排在首位。点击「未读」试试置顶效果。');}
  document.getElementById('reset').onclick=reset;
  reset();
</script>
```
