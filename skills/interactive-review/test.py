"""Offline browser and CLI tests. Optional --demo-dir exports synthetic screenshots and report."""
import argparse, base64, copy, json, os, pathlib, subprocess, tempfile
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parent
parser=argparse.ArgumentParser(); parser.add_argument('--demo-dir',type=pathlib.Path); args=parser.parse_args()

def run(script,*argv,ok=True,env=None):
    p=subprocess.run(['node',str(root/script),*map(str,argv)],capture_output=True,text=True,env=env)
    assert (p.returncode==0)==ok,(script,p.stdout,p.stderr)
    return p.stdout

def save(path,obj):
    path.write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n');return path

with tempfile.TemporaryDirectory() as d, sync_playwright() as p:
    tmp=pathlib.Path(d); report=json.loads((root/'example.json').read_text());
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox']); fixture=browser.new_page(viewport={'width':640,'height':230},device_scale_factor=1)
    def shot(after):
        status='Sending…' if after else 'Waiting for acknowledgement'; extra='<div class="message">Hello, is this item in stock?<small>Sending…</small></div>' if after else '<div class="empty">Message appears after acknowledgement</div>'
        fixture.set_content('<style>*{box-sizing:border-box}body{margin:0;padding:16px;background:#f6f8fa;color:#1f2328;font:15px system-ui}.frame{background:white;border:1px solid #d1d9e0;border-radius:8px;padding:12px}header{border-bottom:1px solid #d1d9e0;font-weight:600;padding-bottom:8px}.message,.empty{margin:16px 0 16px auto;padding:10px;background:#edf3fc;border:1px solid #d1d9e0;border-radius:6px;width:max-content;max-width:100%;font-size:14px}.empty{background:#f6f8fa;color:#59636e}small{display:block;text-align:right;color:#59636e}footer{display:flex;justify-content:space-between;color:#59636e;border-top:1px solid #d1d9e0;padding-top:10px}</style><div class="frame"><header>Customer conversation · synthetic fixture</header>'+extra+'<footer><span>Composer</span><span>'+status+'</span></footer></div>')
        return 'data:image/png;base64,'+base64.b64encode(fixture.screenshot()).decode()
    report['comparisons']=[{'title':'Optimistic message delivery','kind':'illustration','details':'Actual Chromium captures of a synthetic UI fixture, not the reviewed app. Both use 640 × 230 pixels.','before':shot(False),'after':shot(True)}]; fixture.close()
    prev=copy.deepcopy(report);prev['headSha']='c'*40;prev['findings']=prev['findings'][:1];prev['findings'][0]['impact']='Previous round: retry may duplicate delivery.'
    old=save(tmp/'old.json',prev); current=save(tmp/'current.json',report); history=tmp/'report.json';run('compare.mjs',old,current,history);report=json.loads(history.read_text()); assert [x['status'] for x in report['history']['changes']]==['changed','new'];
    out=tmp/'review.html';run('render.mjs',history,out)
    page=browser.new_page(viewport={'width':1280,'height':1000},accept_downloads=True); errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_content(out.read_text());assert page.locator('h1').inner_text()=='Make message retries idempotent'
    page.select_option('#filter','open')
    page.select_option('#action-F-001','accept_risk')
    reason=page.locator('#reason-F-001')
    assert reason.is_visible() and reason.evaluate('e=>e.required')
    reason.fill('   ')
    page.select_option('#outcome','approve')
    assert '0 / 2' in page.inner_text('#progress')
    assert 'Unresolved blockers: F-001.' in page.inner_text('#warning')
    reason.press_sequentially('Time-limited exception')
    assert reason.is_visible() and reason.input_value().endswith('exception')
    reason.blur()
    assert not reason.is_visible() and '1 / 2' in page.inner_text('#progress')
    assert 'Unresolved blockers' not in page.inner_text('#warning')
    assert 'AI verdict: REQUEST CHANGES' in page.inner_text('#warning')
    assert 'Required evidence' in page.inner_text('#warning')
    page.select_option('#action-F-002','defer')
    assert page.inner_text('#count')=='0 of 2'
    assert len(json.loads(page.input_value('#output'))['findings'])==2
    page.select_option('#filter','all')
    page.select_option('#action-F-002','undecided')
    page.select_option('#filter','blocking');assert page.locator('#items article:visible').count()==1;page.select_option('#action-F-001','fix');page.fill('#reason-F-001','Reproduce timeout');page.select_option('#filter','open');assert page.locator('#items article:visible').count()==1
    page.select_option('#outcome','approve');assert json.loads(page.input_value('#output'))['approvalConflict'];page.select_option('#outcome','request_changes');assert not json.loads(page.input_value('#output'))['approvalConflict'];page.locator('#select').click();assert page.locator('#output').evaluate('(e)=>e.selectionEnd===e.value.length')
    page.select_option('#filter','all');page.locator('#items details').first.click();assert page.locator('#items details').first.get_attribute('open') is not None;page.locator('#items details').first.click()
    page.get_by_role('button',name='Message repository',exact=True).click();assert 'owns client IDs' in page.locator('.graph-detail').inner_text();page.get_by_role('button',name='IM service',exact=True).focus();page.keyboard.press('Enter');assert 'deduplicates' in page.locator('.graph-detail').inner_text()
    sim=page.locator('#simulation');assert sim.get_by_role('button',name='Retry').is_disabled();sim.get_by_role('button',name='Send',exact=True).click();sim.get_by_role('button',name='Timeout').click();sim.get_by_role('button',name='Retry').click();sim.get_by_role('button',name='Acknowledge').click();assert sim.locator('[aria-current=true]').inner_text()=='Sent';assert sim.locator('ol li').count()==4;sim.get_by_role('button',name='Reset').click();assert sim.locator('[aria-current=true]').inner_text()=='Idle';assert sim.locator('ol li').count()==0
    page.locator('.compare-range').fill('80');assert page.locator('.after-image').evaluate('(e)=>e.style.clipPath')=='inset(0px 0px 0px 80%)';assert page.locator('.compare-stage img').evaluate_all('(xs)=>xs.every(x=>x.complete&&x.naturalWidth===640)');assert 'changed' in page.locator('#history').inner_text();assert page.locator('.source-link').count()==0
    feedback=page.input_value('#output');page.goto('about:blank');page.set_content(out.read_text());assert page.input_value('#action-F-001')=='undecided';page.locator('.draft-tools summary').click();page.get_by_role('textbox',name='Paste saved feedback JSON').fill(feedback);page.get_by_role('button',name='Restore feedback').click();assert page.input_value('#action-F-001')=='fix';assert page.input_value('#reason-F-001')=='Reproduce timeout';assert 'Draft restored' in page.locator('.draft-tools [role=status]').inner_text()
    draft_input=page.get_by_label('Paste saved feedback JSON')
    status=page.locator('.draft-tools [role=status]')
    def restore_text(value):
        draft_input.fill(value)
        assert status.inner_text()==''
        page.get_by_role('button',name='Restore feedback').click()
        return status.inner_text()

    saved=json.loads(feedback)
    saved['rationale']='复测 🌐\nSecond line'
    saved['outcome']='approve'
    saved['approvalConflict']=False
    assert 'Draft restored' in restore_text(json.dumps(saved))
    before=page.input_value('#output')
    assert json.loads(before)=={**saved,'approvalConflict':True}
    assert 'Draft restored' in restore_text(json.dumps({**saved,'findings':saved['findings'][::-1]}))
    assert page.input_value('#output')==before
    invalid_texts=['','null','[]','{"rationale":private_input}']
    for key,value in [('schemaVersion',1),('reportId','0'*64),('headSha','0'*40),
                      ('baseSha','0'*40),('repository','other/repo'),('demo',False),
                      ('rationale',None),('outcome','unknown'),('findings',[])]:
        invalid_texts.append(json.dumps({**saved,key:value}))
    first,last=saved['findings']
    for row in [None,first,{**last,'action':'unknown'},{**last,'reason':42},
                {**last,'reason':'one\ntwo'},{**last,'findingId':'unknown'}]:
        invalid_texts.append(json.dumps({**saved,'findings':[{**first,'action':'defer'},row]}))
    for text in invalid_texts:
        message=restore_text(text)
        assert message.startswith('Restore rejected:') and 'private_input' not in message
        assert 'TypeError' not in message and 'Cannot read' not in message
        assert page.input_value('#output')==before and page.input_value('#action-F-001')=='fix'
    assert 'Draft restored' in restore_text(feedback)
    with page.expect_download() as dl:page.get_by_role('button',name='Download JSON').click()
    assert json.loads(pathlib.Path(dl.value.path()).read_text())==json.loads(page.input_value('#output'))
    page.locator('.draft-tools summary').click();page.evaluate('window.scrollTo(0,0)');
    if args.demo_dir:
        args.demo_dir.mkdir(parents=True,exist_ok=True);(args.demo_dir/'review-v2.html').write_bytes(out.read_bytes());page.screenshot(path=str(args.demo_dir/'review-v2-desktop.png'),full_page=True)
    page.set_viewport_size({'width':390,'height':844});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');
    if args.demo_dir:page.screenshot(path=str(args.demo_dir/'review-v2-mobile.png'),full_page=True)
    page.emulate_media(color_scheme='dark');assert page.evaluate('getComputedStyle(document.body).backgroundColor')=='rgb(13, 17, 23)';assert not errors,errors
    # Simulate a restricted embed: no same-origin, no downloads, no network needed.
    # Chrome 159 can crash when a sandboxed srcdoc has an about:blank parent.
    embed=browser.new_page()
    host='https://review.test/'
    embed.route(host,lambda route:route.fulfill(
        content_type='text/html',
        body='<iframe sandbox="allow-scripts" allow="clipboard-write &apos;none&apos;" style="width:100%;height:900px"></iframe>',
    ))
    embed.goto(host)
    embed.locator('iframe').evaluate('(e,html)=>e.srcdoc=html',out.read_text())
    frame=embed.frame_locator('iframe')
    frame.get_by_role('button',name='Send',exact=True).click()
    assert frame.locator('#simulation [aria-current=true]').inner_text()=='Sending'
    frame.locator('#action-F-001').select_option('fix')
    assert '"action": "fix"' in frame.locator('#output').input_value()
    # An absent finding is not treated as resolved, and unrelated scopes cannot be compared.
    later=copy.deepcopy(report);later['findings']=later['findings'][:1];later['headSha']='d'*40;laterpath=save(tmp/'later.json',later);run('compare.mjs',history,laterpath,tmp/'later-history.json');assert 'not_reported' in [x['status'] for x in json.loads((tmp/'later-history.json').read_text())['history']['changes']];later['scope']='Different scope';run('compare.mjs',history,save(tmp/'later.json',later),tmp/'later-history.json',ok=False)
    legacy=copy.deepcopy(report);legacy['schemaVersion']=1
    for k in ['architecture','simulation','comparisons','history']:legacy.pop(k,None)
    run('render.mjs',save(tmp/'legacy.json',legacy),tmp/'legacy.html');page.goto('about:blank');page.set_content((tmp/'legacy.html').read_text());assert page.locator('#architecture').count()==0;assert json.loads(page.input_value('#output'))['schemaVersion']==2
    # A broken embedded image must not be shown as a valid comparison.
    broken=copy.deepcopy(report);broken['comparisons'][0]['after']='data:image/png;base64,AAAA';run('render.mjs',save(tmp/'broken.json',broken),tmp/'broken.html');page.goto('about:blank');page.set_content((tmp/'broken.html').read_text());assert page.locator('.compare-range').is_disabled();assert 'split comparison disabled' in page.locator('#visual-diff').inner_text()
    # Reject invalid model, invalid source, malformed image URL and contradictory verdict.
    for modify in [lambda x:x['simulation']['transitions'].append(x['simulation']['transitions'][0]),lambda x:x['tour'][0]['source'].update(path='../secret'),lambda x:x['comparisons'][0].update(before='https://example.com/a.png'),lambda x:x.update(verdict='APPROVE')]:
        invalid=copy.deepcopy(report);modify(invalid);run('render.mjs',save(tmp/'bad.json',invalid),tmp/'bad.html',ok=False)
    # Check a safe commit-pinned URL without claiming the illustrative repo exists.
    real=copy.deepcopy(report);real.pop('history');real['demo']=False;real['findings']=[];real['verdict']='INCONCLUSIVE';real['title']='Literal "&quot; </script><script>window.injected=1</script>';realpath=save(tmp/'real.json',real);run('render.mjs',realpath,tmp/'real.html');page.goto('about:blank');page.set_content((tmp/'real.html').read_text());assert page.locator('h1').inner_text()==real['title'];assert not page.evaluate('Boolean(window.injected)');assert page.locator('.source-link').first.get_attribute('href')=='https://github.com/example/im-client/blob/'+real['headSha']+'/lib/messages/repository.dart#L42-L57'
    # Mock the official CLI, never make a network request or publish a synthetic fixture.
    pr='https://github.com/example/im-client/pull/1';run('publish.mjs',current,pr,'--dry-run',ok=False);run('publish.mjs',realpath,'https://github.com/wrong/repo/pull/1','--dry-run',ok=False);assert not json.loads(run('publish.mjs',realpath,pr,'--dry-run'))['verifiedRemote'];
    gh=tmp/'gh';gh.write_text('#!/usr/bin/env python3\nimport json,os,sys,pathlib\na=sys.argv[1:]\nif a[:2]==["pr","view"]: print(json.dumps({"headRefOid":os.environ["MOCK_HEAD"],"url":a[2]}))\nelse:\n assert a[:2]==["pr-artifact","publish"] and pathlib.Path(a[3]).is_file()\n pathlib.Path(os.environ["MOCK_LOG"]).with_suffix(".html").write_bytes(pathlib.Path(a[3]).read_bytes())\n pathlib.Path(os.environ["MOCK_LOG"]).write_text(json.dumps(a))\n print("mock publication")\n');gh.chmod(0o755);log=tmp/'gh.json';env={**os.environ,'PATH':str(tmp)+os.pathsep+os.environ['PATH'],'MOCK_HEAD':real['headSha'],'MOCK_LOG':str(log)};run('publish.mjs',realpath,pr,env=env);assert json.loads(log.read_text())[-4:]==['--name','interactive-review','--commit',real['headSha']];log.unlink();env['MOCK_HEAD']='0'*40;run('publish.mjs',realpath,pr,env=env,ok=False);assert not log.exists();assert not errors,errors
    # GitHub inserts the published fragment into an existing scripts-only sandbox.
    published=log.with_suffix('.html').read_text()
    host_body=frame.locator('body')
    insert_fragment='(body,html)=>{body.innerHTML=html}'
    host_body.evaluate(insert_fragment,(tmp/'real.html').read_text())
    assert frame.locator('h1').inner_text()=='' and frame.locator('#output').input_value()==''
    host_body.evaluate(insert_fragment,published)
    nested=frame.locator('iframe')
    assert nested.get_attribute('sandbox')=='allow-scripts'
    assert nested.get_attribute('srcdoc')==(tmp/'real.html').read_text()
    preview=frame.frame_locator('iframe')
    assert preview.locator('h1').inner_text()==real['title']
    assert not preview.locator('body').evaluate('()=>Boolean(window.injected)')
    preview.locator('#note').fill('Preview check')
    preview.locator('#outcome').select_option('request_evidence')
    draft=json.loads(preview.locator('#output').input_value())
    assert draft['rationale']=='Preview check' and draft['outcome']=='request_evidence'
    preview.locator('.draft-tools summary').click()
    pasted=preview.get_by_label('Paste saved feedback JSON')
    submit=preview.get_by_role('button',name='Restore feedback')
    preview.locator('#note').fill('Unsaved')
    pasted.fill(json.dumps(draft))
    submit.click()
    assert json.loads(preview.locator('#output').input_value())==draft
    for invalid in [feedback,'{',json.dumps({**draft,'reportId':'0'*64})]:
        pasted.fill(invalid)
        assert preview.locator('.draft-tools [role=status]').inner_text()==''
        submit.click()
        assert 'Restore rejected' in preview.locator('.draft-tools [role=status]').inner_text()
        assert json.loads(preview.locator('#output').input_value())==draft
    # srcdoc fragments resolve against the parent URL. Navigation must retain the draft.
    for target in ['overview','behavior','architecture','simulation','visual-diff','tour','evidence','findings','decision']:
        section=preview.locator('#'+target)
        label=section.locator('h2').first.inner_text()
        preview.get_by_role('navigation').get_by_role('button',name={'behavior':'Behavior','evidence':'Evidence','decision':'Decision'}.get(target,label),exact=True).click(timeout=3000)
        assert section.evaluate('(e)=>e===document.activeElement && e.getBoundingClientRect().top<innerHeight && e.getBoundingClientRect().bottom>0')
    assert json.loads(preview.locator('#output').input_value())==draft
    assert preview.get_by_text('Download JSON',exact=True).count()==0
    preview.locator('#select').click()
    selected='e=>e===document.activeElement && e.selectionStart===0 && e.selectionEnd===e.value.length && e.value.length>0'
    assert preview.locator('#output').evaluate(selected)
    assert 'Text selected' in preview.locator('#select + [role=status]').inner_text()
    preview.locator('#locations summary').first.click()
    preview.get_by_role('button',name='Copy source URL').first.click()
    field=preview.locator('#locations input[readonly]').first
    assert field.evaluate(selected)
    assert 'Text selected' in preview.locator('#locations [role=status]').first.inner_text()
    assert preview.locator('#select + [role=status]').inner_text()==''
    assert field.input_value()==page.locator('.source-link').first.get_attribute('href')
    assert draft['reportId']==json.loads(page.input_value('#output'))['reportId']
    # Exercise allowed and denied writes without touching the system clipboard.
    page.evaluate('''() => {
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
        writeText: async text=>{window.copied=text}
      }})
    }''')
    page.locator('#note').fill('Copy the current draft')
    page.get_by_role('button',name='Copy feedback').click()
    assert page.evaluate('window.copied')==page.input_value('#output')
    assert page.get_by_text('Copied to clipboard.',exact=True).is_visible()
    page.evaluate("()=>{navigator.clipboard.writeText=async()=>{throw new DOMException('Denied','NotAllowedError')}}")
    page.locator('#select').click()
    assert page.locator('#output').evaluate(selected)
    assert page.get_by_text('Text selected.',exact=False).is_visible()
    assert not errors,errors
    browser.close();print('PASS: Chromium review interactions, graph, model, visual diff, history, import/export, injection, validation, mobile/dark, restricted iframe and mocked GitHub publication')
