"""Offline browser and CLI tests. Optional --demo-dir exports synthetic screenshots and report."""
import argparse, base64, copy, json, os, pathlib, subprocess, tempfile
from playwright.sync_api import sync_playwright
cli=pathlib.Path(__file__).resolve().parents[1]
esk=['node',str(cli/'bin/esk.mjs'),'review']
parser=argparse.ArgumentParser(); parser.add_argument('--demo-dir',type=pathlib.Path); args=parser.parse_args()

def run(script,*argv,ok=True,env=None):
    p=subprocess.run([*esk,script.removesuffix('.mjs'),*map(str,argv)],capture_output=True,text=True,env=env)
    assert (p.returncode==0)==ok,(script,p.stdout,p.stderr)
    return p.stdout

def save(path,obj):
    path.write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n');return path

with tempfile.TemporaryDirectory() as d, sync_playwright() as p:
    tmp=pathlib.Path(d); report=json.loads((cli.parents[1]/'skills/interactive-review/example.json').read_text());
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
    license_text=subprocess.check_output(['node','--input-type=module','-e',"import {readFileSync} from 'node:fs';process.stdout.write(readFileSync(new URL('./LICENSE',import.meta.resolve('pele/package.json'))))"],cwd=cli,text=True)
    assert license_text.strip() and page.locator('#pele-license').text_content()==license_text
    assert report['schemaVersion']==json.loads(page.input_value('#output'))['schemaVersion']==1
    assert page.locator('#decision').get_by_role('button',name='Send',exact=True).count()==0
    assert page.locator('#findings').is_visible() and page.locator('#progress').is_visible()
    assert page.locator('nav a[href="#findings"]').is_visible()
    assert page.locator('html').get_attribute('lang')=='en'
    assert '审查概览' not in out.read_text()
    zh=dict(report,locale='zh-CN',title='消息重试审查',scope='消息发送')
    zh_path=save(tmp/'zh.json',zh)
    run('render.mjs',zh_path,tmp/'zh.html')
    chinese=browser.new_page(locale='en-US',viewport={'width':375,'height':812})
    chinese.on('pageerror',lambda e:errors.append(str(e)))
    chinese.goto((tmp/'zh.html').as_uri())
    assert chinese.locator('html').get_attribute('lang')=='zh-CN'
    assert chinese.title()=='交互式代码审查' and chinese.inner_text('h1')==zh['title']
    assert chinese.get_by_role('radio',name='跟随系统').is_checked()
    assert chinese.inner_text('#overview h2')=='审查概览'
    assert chinese.inner_text('#action-F-001 option[value=accept_risk]')=='接受风险'
    assert '未执行' in chinese.inner_text('#checks')
    assert '新增' in chinese.inner_text('#history')
    assert chinese.locator('#architecture svg').get_attribute('aria-label')=='架构图'
    assert chinese.locator('#simulation').get_by_role('button',name='重置').count()==1
    assert chinese.locator('.compare-range').get_attribute('aria-label').startswith('调整前后对比分界线')
    assert chinese.evaluate('document.documentElement.scrollWidth<=innerWidth')
    chinese.select_option('#outcome','request_changes')
    chinese.select_option('#action-F-001','accept_risk')
    chinese.fill('#reason-F-001','已评估')
    draft=chinese.input_value('#output')
    assert json.loads(draft)['outcome']=='request_changes'
    assert json.loads(draft)['findings'][0]['action']=='accept_risk'
    assert chinese.locator('#output').is_hidden()
    assert '已自动保存' in chinese.inner_text('#draft-status')
    chinese.reload()
    assert '已恢复草稿' in chinese.inner_text('#draft-status')
    assert chinese.input_value('#output')==draft
    chinese.close()
    with subprocess.Popen([*esk,'serve',str(zh_path),'--no-open'],
                          stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True) as first_server:
        try:
            first_url=first_server.stderr.readline().strip()
            tab=browser.new_page()
            tab.goto(first_url)
            tab.fill('#note','上轮草稿 </script> __REVIEW_DATA__')
            tab.select_option('#action-F-001','defer')
            tab.get_by_text('草稿已自动保存到本机。').wait_for(timeout=4000)
            draft_file=next(tmp.glob('zh.*.draft.json'))
            assert draft_file.stat().st_mode & 0o077==0
            assert not (tmp/'zh.feedback.json').exists()
            tab.close()
        finally:
            first_server.terminate()
    target=tmp/'zh.feedback.json'
    with subprocess.Popen([*esk,'serve',str(zh_path),'--no-open'],
                          stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True) as server:
        try:
            url=server.stderr.readline().strip()
            assert url.startswith('http://127.0.0.1:'),url
            live=browser.new_page()
            live.goto(url)
            assert live.input_value('#note')=='上轮草稿 </script> __REVIEW_DATA__'
            assert live.input_value('#action-F-001')=='defer'
            assert '已恢复草稿' in live.inner_text('#draft-status')
            stale=browser.new_page()
            stale.goto(url)
            stale_editor=browser.new_page()
            stale_editor.goto(url)
            live.select_option('#outcome','approve')
            live.fill('#note','保留理由')
            live.select_option('#action-F-001','fix')
            expected=json.loads(live.input_value('#output'))
            assert expected['approvalConflict'] and '未解决的阻塞问题' in live.inner_text('#warning')
            origin=live.evaluate('location.origin')
            def post(data,source=origin):
                return live.request.post(url+'feedback',data=data,headers={'Origin':source}).status
            assert expected['schemaVersion']==1
            assert post(dict(expected,schemaVersion=2))==400
            assert post(expected,'https://example.org')==403
            assert post(dict(expected,reportId='stale'))==400
            assert post(dict(expected,findings=expected['findings'][:1]*2))==400
            assert post(dict(expected,rationale='x'*1048577))==413
            live.get_by_text('草稿已自动保存到本机。').wait_for(timeout=4000)
            assert live.request.post(url+'draft',data=dict(expected,rationale='stale'),
                headers={'Origin':origin,'If-Match':'"0"'}).status==412
            assert post(expected)==412
            stale.click('#send')
            stale.get_by_text('其他页面已保存新版草稿',exact=False).wait_for(timeout=4000)
            assert stale.locator('#send').is_disabled() and stale.inner_text('#send')=='发送反馈'
            assert json.loads(stale.input_value('#output'))['rationale'].startswith('上轮草稿')
            stale_editor.fill('#note','旧页面继续编辑')
            stale_editor.fill('#reason-F-001','不允许跳过版本检查')
            stale_editor.get_by_text('其他页面已保存新版草稿',exact=False).wait_for(timeout=4000)
            assert stale_editor.locator('#send').is_disabled()
            assert '旧页面继续编辑' in stale_editor.input_value('#output')
            stale.close()
            stale_editor.close()
            assert json.loads(draft_file.read_text())==dict(expected,draft=True)
            assert not target.exists()
            target.write_text('existing')
            live.locator('#decision').get_by_role('button',name='发送反馈',exact=True).click()
            live.locator('#decision').get_by_role('button',name='重试').wait_for()
            assert target.read_text()=='existing'
            assert json.loads(draft_file.read_text())==dict(expected,draft=True)
            live.reload()
            assert json.loads(live.input_value('#output'))==expected
            target.rename(tmp/'existing')
            live.evaluate("""() => {
                const original=window.fetch;
                window.fetch=async(url,opts)=>{
                    const response=await original(url,{...opts,body:JSON.stringify({...JSON.parse(opts.body),approvalConflict:false})});
                    if(url==='./draft'&&!window.releaseDraft){
                        await new Promise(resolve=>{window.releaseDraft=resolve});
                    }
                    return response;
                };
            }""")
            live.fill('#note','等待自动保存回执')
            live.wait_for_function('!!window.releaseDraft')
            live.fill('#note','最后一次输入')
            expected['rationale']='最后一次输入'
            live.locator('#send').click()
            assert not target.exists()
            live.evaluate('window.releaseDraft()')
            sent=live.get_by_role('button',name='✓ 已发送')
            sent.wait_for(timeout=5000)
            assert sent.is_disabled() and live.locator('#note').is_disabled()
            stdout,stderr=server.communicate(timeout=5)
            assert server.returncode==0 and json.loads(stdout)==json.loads(target.read_text())==expected,stderr
            assert not draft_file.exists()
            live.close()
            run('serve.mjs',zh_path,'--no-open',ok=False)
        finally:
            if server.poll() is None:server.kill()
    # Feed the actual submitted JSON into a follow-up, never into this round's controls.
    assert json.loads(run('compare.mjs',zh_path,'--feedback',target))==expected
    # Capture stdout over a pipe larger than its buffer, within the submission limit.
    large=dict(expected,rationale='复验'*140000)
    large_file=save(tmp/'large.json',large)
    assert 65536<large_file.stat().st_size<1048576
    assert json.loads(run('compare.mjs',zh_path,'--feedback',large_file))==large
    follow=dict(zh,headSha='d'*40,findings=zh['findings'][:1])
    follow_path=save(tmp/'follow.json',follow)
    check_path=tmp/'checks.json'
    review=browser.new_page(viewport={'width':375,'height':812})
    review.on('pageerror',lambda e:errors.append(str(e)))
    def compare_feedback(feedback_path,checks=None,ok=True,result=None):
        if result is None:result=tmp/('feedback-only.json' if ok else 'invalid-output.json')
        options=['--checks',save(check_path,checks)] if checks is not None else []
        run('compare.mjs',zh_path,follow_path,result,'--feedback',feedback_path,*options,ok=ok)
        if ok:
            run('render.mjs',result,tmp/'follow.html')
            review.goto((tmp/'follow.html').as_uri())
            return review.inner_text('#history')
    summary=compare_feedback(target)
    assert '上轮人工反馈 · 修复' in summary and '最后一次输入' in summary
    assert '批准意见存在冲突' in summary and '本轮未报告' in summary and '未复验' in summary
    assert '已验证解决' not in summary and review.input_value('#action-F-001')=='undecided'
    assert review.input_value('#outcome')=='undecided' and review.input_value('#note')==''
    checks=dict(previousReportId=expected['reportId'],headSha=follow['headSha'],findings=[
        dict(findingId='F-001',status='still_present',evidence='重试仍重复'),
        dict(findingId='F-002',status='resolved',evidence='读屏复验通过')])
    checked=tmp/'checked.json'
    summary=compare_feedback(target,checks,result=checked)
    assert '仍然存在 · 重试仍重复' in summary and '已验证解决 · 读屏复验通过' in summary
    assert json.loads(checked.read_text())['verdict']==follow['verdict']
    assert checked.stat().st_mode & 0o077==0
    for existing in [zh_path,follow_path,target,check_path,checked]:
        original=existing.read_bytes()
        run('compare.mjs',zh_path,follow_path,existing,'--feedback',target,'--checks',check_path,ok=False)
        assert existing.read_bytes()==original
    # Invalid inputs must fail even with a fresh destination.
    result=tmp/'invalid-output.json'
    for bad in [dict(expected,schemaVersion=2),dict(expected,draft=True),dict(expected,reportId='0'*64),dict(expected,headSha='a'*40),
                dict(expected,findings=expected['findings'][:1]*2),dict(expected,findings=[])]:
        compare_feedback(save(tmp/'invalid.json',bad),ok=False)
    compare_feedback(save(tmp/'old.draft.json',expected),ok=False)
    first,second=checks['findings']
    for bad in [dict(checks,headSha='a'*40),dict(checks,previousReportId='x'),
                dict(checks,findings=[first,first]),dict(checks,findings=[dict(first,evidence=' ')]),
                dict(checks,findings=[dict(first,status='resolved')]),
                dict(checks,findings=[dict(second,status='still_present')]),
                dict(checks,findings=[dict(first,findingId='unknown')])]:
        compare_feedback(target,bad,ok=False)
    risk=dict(checks,findings=[dict(second,status='risk_confirmed',evidence='仅限内测')])
    compare_feedback(target,risk,ok=False)
    prior=copy.deepcopy(expected)
    prior['approvalConflict']=False
    prior['findings'][1].update(action='accept_risk',reason=' ')
    compare_feedback(save(tmp/'risk.json',prior),risk,ok=False)
    prior['findings'][1]['reason']='限定范围 </script><script>window.injected=true</script>'
    assert not result.exists()
    result=tmp/'risk-history.json'
    summary=compare_feedback(save(tmp/'risk.json',prior),risk,result=result)
    assert '接受风险的条件仍成立 · 仅限内测' in summary and '批准意见存在冲突' in summary
    assert prior['findings'][1]['reason'] in summary and not review.evaluate('Boolean(window.injected)')
    assert review.evaluate('document.documentElement.scrollWidth<=innerWidth')
    tampered=json.loads(result.read_text())
    tampered['history']['feedback']['reportId']='f'*64
    run('render.mjs',save(tmp/'tampered.json',tampered),tmp/'invalid.html',ok=False)
    review.close()
    themed=browser.new_page(color_scheme='dark')
    themed.goto(out.as_uri())
    def check_theme(tab,choice,scheme):
        assert tab.get_by_role('radio',name=choice).is_checked()
        tab.wait_for_function('scheme => getComputedStyle(document.documentElement).colorScheme === scheme',arg=scheme)
    check_theme(themed,'Follow system','dark')
    themed.get_by_role('radio',name='Light').click()
    themed.reload()
    check_theme(themed,'Light','light')
    themed.emulate_media(color_scheme='light')
    themed.get_by_role('radio',name='Dark').click()
    themed.reload()
    check_theme(themed,'Dark','dark')
    themed.get_by_role('radio',name='Follow system').click()
    themed.reload()
    check_theme(themed,'Follow system','light')
    themed.emulate_media(color_scheme='dark')
    check_theme(themed,'Follow system','dark')
    themed.close()
    # about:blank has no storage access.
    page.get_by_role('radio',name='Dark').click()
    check_theme(page,'Dark','dark')
    page.get_by_role('radio',name='Follow system').click()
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
    page.get_by_role('button',name='Message repository',exact=True).click();assert 'owns client IDs' in page.locator('#architecture .graph-detail').inner_text();page.get_by_role('button',name='IM service',exact=True).focus();page.keyboard.press('Enter');assert 'deduplicates' in page.locator('#architecture .graph-detail').inner_text()
    page.locator('#flow').get_by_role('button',name='Retry as B').press('Enter')
    assert 'F-001' in page.locator('#flow .graph-detail').inner_text()
    assert 'Timeout and manual retry' in page.locator('#flow .graph-list').inner_text()
    assert page.locator('#sequence .rightward').count()==2
    page.locator('#sequence .leftward summary').click()
    assert page.locator('#sequence .leftward p').is_visible()
    sim=page.locator('#simulation');assert sim.get_by_role('button',name='Retry').is_disabled();sim.get_by_role('button',name='Send',exact=True).click();sim.get_by_role('button',name='Timeout').click();sim.get_by_role('button',name='Retry').click();sim.get_by_role('button',name='Acknowledge').click();assert sim.locator('[aria-current=true]').inner_text()=='Sent';assert sim.locator('ol li').count()==4;sim.get_by_role('button',name='Reset').click();assert sim.locator('[aria-current=true]').inner_text()=='Idle';assert sim.locator('ol li').count()==0
    page.locator('.compare-range').fill('80');assert page.locator('.after-image').evaluate('(e)=>e.style.clipPath')=='inset(0px 0px 0px 80%)';assert page.locator('.compare-stage img').evaluate_all('(xs)=>xs.every(x=>x.complete&&x.naturalWidth===640)');assert 'changed' in page.locator('#history').inner_text();assert page.locator('.source-link').count()==0
    assert page.locator('#output').is_hidden()
    assert 'Autosave unavailable' in page.inner_text('#draft-status')
    local=browser.new_page()
    local.goto(out.as_uri())
    local.select_option('#action-F-001','fix')
    local.fill('#reason-F-001','Reproduce timeout')
    feedback=local.input_value('#output')
    local.reload()
    assert local.input_value('#output')==feedback
    def restore_text(value):
        local.evaluate("v=>localStorage.setItem('interactive-review.draft.'+r.reportId,v)",value)
        local.reload()
        return local.inner_text('#draft-status')

    saved=json.loads(feedback)
    saved['rationale']='复测 🌐\nSecond line'
    saved['outcome']='approve'
    saved['approvalConflict']=False
    assert 'Draft restored' in restore_text(json.dumps(saved))
    before=local.input_value('#output')
    assert json.loads(before)=={**saved,'approvalConflict':True}
    assert 'Draft restored' in restore_text(json.dumps({**saved,'findings':saved['findings'][::-1]}))
    assert local.input_value('#output')==before
    invalid_texts=['','null','[]','{"rationale":private_input}']
    for key,value in [('schemaVersion',2),('reportId','0'*64),('headSha','0'*40),
                      ('baseSha','0'*40),('repository','other/repo'),('demo',False),
                      ('rationale',None),('outcome','unknown'),('findings',[])]:
        invalid_texts.append(json.dumps({**saved,key:value}))
    first,last=saved['findings']
    for row in [None,first,{**last,'action':'unknown'},{**last,'reason':42},
                {**last,'reason':'one\ntwo'},{**last,'findingId':'unknown'}]:
        invalid_texts.append(json.dumps({**saved,'findings':[{**first,'action':'defer'},row]}))
    for text in invalid_texts:
        message=restore_text(text)
        assert 'could not be restored' in message and 'private_input' not in message
        assert 'TypeError' not in message and 'Cannot read' not in message
        assert local.input_value('#action-F-001')=='undecided'
        assert local.input_value('#note')==''
    local.close()
    page.evaluate('window.scrollTo(0,0)')
    if args.demo_dir:
        args.demo_dir.mkdir(parents=True,exist_ok=True);(args.demo_dir/'review-v1.html').write_bytes(out.read_bytes());page.screenshot(path=str(args.demo_dir/'review-v1-desktop.png'),full_page=True)
    page.set_viewport_size({'width':390,'height':844});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');
    if args.demo_dir:page.screenshot(path=str(args.demo_dir/'review-v1-mobile.png'),full_page=True)
    page.emulate_media(color_scheme='dark');check_theme(page,'Follow system','dark');assert page.evaluate('getComputedStyle(document.body).backgroundColor')=='rgb(13, 17, 23)';assert not errors,errors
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
    later=copy.deepcopy(report);later['findings']=later['findings'][:1];later['headSha']='d'*40;laterpath=save(tmp/'later.json',later);run('compare.mjs',history,laterpath,tmp/'later-history.json');assert 'not_reported' in [x['status'] for x in json.loads((tmp/'later-history.json').read_text())['history']['changes']];later['scope']='Different scope';run('compare.mjs',history,save(tmp/'later.json',later),tmp/'different-scope.json',ok=False)
    for invalid in [dict(report,schemaVersion=2),dict(report,locale='fr'),{k:v for k,v in report.items() if k!='locale'}]:
        run('render.mjs',save(tmp/'invalid.json',invalid),tmp/'invalid.html',ok=False)
    # A broken embedded image must not be shown as a valid comparison.
    broken=copy.deepcopy(report);broken['comparisons'][0]['after']='data:image/png;base64,AAAA';run('render.mjs',save(tmp/'broken.json',broken),tmp/'broken.html');page.goto('about:blank');page.set_content((tmp/'broken.html').read_text());assert page.locator('.compare-range').is_disabled();assert 'split comparison disabled' in page.locator('#visual-diff').inner_text()
    # Reject invalid model, invalid source, malformed image URL and contradictory verdict.
    for modify in [lambda x:x['sequence']['messages'][0].update(to='Missing'),
                   lambda x:x['flow']['edges'][0].update(to='Missing'),
                   lambda x:x['simulation']['transitions'].append(x['simulation']['transitions'][0]),lambda x:x['tour'][0]['source'].update(path='../secret'),lambda x:x['comparisons'][0].update(before='https://example.com/a.png'),lambda x:x.update(verdict='APPROVE')]:
        invalid=copy.deepcopy(report);modify(invalid);run('render.mjs',save(tmp/'bad.json',invalid),tmp/'bad.html',ok=False)
    # Check a safe commit-pinned URL without claiming the illustrative repo exists.
    real=copy.deepcopy(report);real.pop('history');real['demo']=False;real['findings']=[];real['verdict']='INCONCLUSIVE';real['title']='Literal "&quot; </script><script>window.injected=1</script>';realpath=save(tmp/'real.json',real);run('render.mjs',realpath,tmp/'real.html');page.goto('about:blank');page.set_content((tmp/'real.html').read_text());assert page.locator('h1').inner_text()==real['title'];assert not page.evaluate('Boolean(window.injected)');assert page.locator('.source-link').first.get_attribute('href')=='https://github.com/example/im-client/blob/'+real['headSha']+'/lib/messages/repository.dart#L42-L57'
    # Mock the official CLI, never make a network request or publish a synthetic fixture.
    assert page.locator('#findings').is_hidden() and page.locator('#progress').is_hidden()
    assert not page.locator('nav a[href="#findings"]').count()
    assert page.locator('#outcome').is_visible() and page.locator('#select').is_visible()
    for width in [1145,390]:
        page.set_viewport_size({'width':width,'height':844})
        page.wait_for_function("getComputedStyle(document.documentElement).scrollPaddingTop===document.querySelector('nav').offsetHeight+'px'")
        page.locator('nav a[href="#flow"]').click()
        page.wait_for_function("scrollY>0 && document.querySelector('#flow').getBoundingClientRect().top>=document.querySelector('nav').getBoundingClientRect().bottom")
        assert page.locator('header').evaluate('el=>el.getBoundingClientRect().bottom<=0')
        assert page.locator('nav').bounding_box()['y']==0
        if width>760:
            assert page.locator('#decision').bounding_box()['y']>=page.locator('nav').bounding_box()['height']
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
    assert preview.locator('#pele-license').text_content()==license_text
    assert preview.locator('h1').inner_text()==real['title']
    assert not preview.locator('body').evaluate('()=>Boolean(window.injected)')
    preview.locator('#note').fill('Preview check')
    preview.locator('#outcome').select_option('request_evidence')
    draft=json.loads(preview.locator('#output').input_value())
    assert draft['rationale']=='Preview check' and draft['outcome']=='request_evidence'
    assert preview.locator('#output').is_hidden()
    assert 'Autosave unavailable' in preview.locator('#draft-status').inner_text()
    # srcdoc fragments resolve against the parent URL. Navigation must retain the draft.
    assert preview.get_by_role('navigation').get_by_role('button',name='Findings').count()==0
    for target in ['overview','behavior','architecture','flow','sequence','simulation','visual-diff','tour','evidence','decision']:
        section=preview.locator('#'+target)
        label=section.locator('h2').first.inner_text()
        preview.get_by_role('navigation').get_by_role('button',name={'behavior':'Behavior','evidence':'Evidence','decision':'Decision'}.get(target,label),exact=True).click(timeout=3000)
        assert section.evaluate('(e)=>e===document.activeElement && e.getBoundingClientRect().top<innerHeight && e.getBoundingClientRect().bottom>0')
    assert json.loads(preview.locator('#output').input_value())==draft
    assert preview.get_by_text('Download JSON',exact=True).count()==0
    preview.locator('#select').click()
    selected='e=>e===document.activeElement && e.selectionStart===0 && e.selectionEnd===e.value.length && e.value.length>0'
    assert preview.locator('#output').evaluate(selected)
    assert 'Text selected' in preview.locator('#actions + [role=status]').inner_text()
    preview.locator('#locations summary').first.click()
    preview.get_by_role('button',name='Copy source URL').first.click()
    field=preview.locator('#locations input[readonly]').first
    assert field.evaluate(selected)
    assert 'Text selected' in preview.locator('#locations [role=status]').first.inner_text()
    assert preview.locator('#actions + [role=status]').inner_text()==''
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
    # Load the generated report with networking disabled, including hostile diagram labels.
    hostile=copy.deepcopy(report)
    hostile['flow']['nodes'][1]['title']='中文 "] --> hacked[\"<img src=x onerror=alert(1)> 🧪'
    hostile['flow']['edges'][0]['label']='回执 | "] <script>window.diagramInjected=1</script>'
    hostile['sequence']['messages'][0]['label']='发送: "] <img src=x onerror=alert(2)>'
    hostile['simulation']['states'][0]['label']='初始 "] --> evil[\"状态'
    hostilepath=save(tmp/'hostile.json',hostile);run('render.mjs',hostilepath,tmp/'hostile.html')
    offline=browser.new_context(offline=True,viewport={'width':1280,'height':1000})
    offline_page=offline.new_page();network=[];offline_errors=[]
    offline_page.on('request',lambda req:network.append(req.url))
    offline_page.on('pageerror',lambda error:offline_errors.append(str(error)))
    offline_page.set_content((tmp/'hostile.html').read_text())
    assert offline_page.locator('#flow .pele-node').count()==3
    assert offline_page.locator('#flow .pele-node').nth(1).locator('title').text_content()==hostile['flow']['nodes'][1]['title']
    assert hostile['flow']['edges'][0]['label'] in offline_page.locator('#flow .graph-list').inner_text()
    assert hostile['sequence']['messages'][0]['label'] in offline_page.locator('#sequence .sequence-messages').inner_text()
    assert offline_page.locator('#sequence .pele-edge-label').first.locator('title').text_content()==hostile['sequence']['messages'][0]['label']
    assert offline_page.locator('#simulation .pele-state').count()>0
    offline_page.locator('#flow').get_by_role('button',name='Retry as B').press('Enter')
    assert 'F-001' in offline_page.locator('#flow .graph-detail').inner_text()
    offline_page.locator('#flow').get_by_role('button',name='Retry as B').focus()
    assert offline_page.locator('#flow').get_by_role('button',name='Retry as B').evaluate('(e)=>document.activeElement===e')
    offline_page.set_viewport_size({'width':390,'height':844})
    offline_page.wait_for_timeout(150)
    assert 'F-001' in offline_page.locator('#flow .graph-detail').inner_text()
    assert offline_page.locator('#flow .graph-node.selected').get_attribute('aria-label')=='Retry as B'
    assert offline_page.locator('#flow').get_by_role('button',name='Retry as B').evaluate('(e)=>document.activeElement===e')
    offline_page.locator('#flow').get_by_role('button',name='Send A').press('Enter')
    assert 'Insert the pending message' in offline_page.locator('#flow .graph-detail').inner_text()
    offline_page.locator('#simulation').get_by_role('button',name='Send',exact=True).click()
    assert offline_page.locator('#simulation .pele-node.current .pele-label').text_content()=='Sending'
    assert not offline_page.evaluate('Boolean(window.diagramInjected)')
    assert not offline_page.locator('#flow img').count()
    # Labels requiring truncation retain their full text outside the geometry.
    labels=copy.deepcopy(report)
    longtext='😀'*60
    labels['flow']['nodes'][0]['title']=longtext
    labels['flow']['edges'][0]['label']=longtext
    labels['sequence']['participants'][0]=longtext
    for message in labels['sequence']['messages']:
        if message['from']=='Client': message['from']=longtext
        if message['to']=='Client': message['to']=longtext
    labels['sequence']['messages'][0]['label']=longtext
    labels['simulation']['states'][0]['label']=longtext
    labels['simulation']['transitions'][0]['event']=longtext
    run('render.mjs',save(tmp/'labels.json',labels),tmp/'labels.html')
    offline_page.goto('about:blank');offline_page.set_content((tmp/'labels.html').read_text())
    for selector in ['#flow .pele-node[data-id=n0]','#flow .pele-edge-label',
                     '#sequence .pele-node[data-id=p0]', '#sequence .pele-edge-label',
                     '#simulation .pele-node[data-id=s0]', '#simulation .pele-edge-label']:
        group=offline_page.locator(selector).first
        assert group.locator('title').first.text_content()==longtext,selector
        assert group.locator('text').first.text_content().endswith('…'),selector
        # Nodes and boxed edge labels must fit within their drawn boxes.
        if group.locator('rect').count():
            assert group.evaluate('(g)=>g.querySelector(\"text\").getBBox().width <= g.querySelector(\"rect\").getBBox().width + 1'),selector
    offline_page.locator('#flow').get_by_role('button',name=longtext).click()
    assert longtext in offline_page.locator('#flow .graph-detail').inner_text()
    assert longtext in offline_page.locator('#flow .graph-list').inner_text()
    assert longtext in offline_page.locator('#sequence .sequence-messages').inner_text()
    assert longtext in offline_page.locator('#simulation .state-track').inner_text()
    # Disconnected, reverse and cyclic dependencies must retain layer ordering.
    layered=copy.deepcopy(report)
    layered['architecture']={'nodes':[
        {'id':'server','title':'Server','detail':'Backend layer','layer':3},
        {'id':'client','title':'Client','detail':'Frontend layer','layer':0},
        {'id':'db','title':'Database','detail':'Middle layer','layer':1},
        {'id':'other','title':'Other','detail':'Same frontend layer','layer':0}],
        'edges':[{'from':'server','to':'client','label':'callback','change':'added'},
                 {'from':'client','to':'server','label':'request','change':'unchanged'}]}
    run('render.mjs',save(tmp/'layered.json',layered),tmp/'layered.html')
    offline_page.goto('about:blank');offline_page.set_content((tmp/'layered.html').read_text())
    positions=[offline_page.locator('#architecture .pele-cluster[data-id=layer'+str(i)+'] rect').first.bounding_box() for i in [0,1,3]]
    assert positions[0]['x']+positions[0]['width'] < positions[1]['x']
    assert positions[1]['x']+positions[1]['width'] < positions[2]['x']
    for i,name in [(0,'Client'),(0,'Other'),(1,'Database'),(3,'Server')]:
        cluster=offline_page.locator('#architecture .pele-cluster[data-id=layer'+str(i)+'] rect').first.bounding_box()
        node=offline_page.locator('#architecture').get_by_role('button',name=name).bounding_box()
        assert cluster['x']<=node['x'] and node['x']+node['width']<=cluster['x']+cluster['width']+1
    offline_page.locator('#architecture').get_by_role('button',name='Server').press('Enter')
    assert 'Backend layer' in offline_page.locator('#architecture .graph-detail').inner_text()
    assert offline_page.locator('#architecture .graph-list li').count()==2
    assert offline_page.locator('#architecture .pele-edges .pele-edge').count()==2
    assert 'added' in offline_page.locator('#architecture .pele-edges .pele-edge').nth(0).get_attribute('class')
    assert 'unchanged' in offline_page.locator('#architecture .pele-edges .pele-edge').nth(1).get_attribute('class')
    assert [x.text_content() for x in offline_page.locator('#architecture .pele-edge-label text').all()]==['callback','request']
    assert offline_page.locator('#architecture .graph-scroll').evaluate('(e)=>e.scrollWidth>e.clientWidth')
    # Previously valid sparse and repeated-edge models must remain renderable.
    sparse=copy.deepcopy(report)
    sparse['architecture']['nodes']=sparse['architecture']['nodes'][:1]
    sparse['architecture']['edges']=[]
    sparse['flow']['edges'].append({'from':'send','to':'done','label':'Another acknowledgement'})
    sparse['simulation']={'initial':'only','states':[{'id':'only','label':'Only'}],'transitions':[]}
    run('render.mjs',save(tmp/'sparse.json',sparse),tmp/'sparse.html')
    offline_page.goto('about:blank')
    offline_page.set_content((tmp/'sparse.html').read_text())
    assert offline_page.locator('#architecture .graph-node').count()==1
    assert offline_page.locator('#flow .graph-list li').count()==3
    assert offline_page.locator('#simulation .pele-node').count()==1
    assert not network,network
    assert not offline_errors,offline_errors
    offline.close()
    browser.close();print('PASS: concurrent drafts, feedback-linked rechecks, one-shot HTTP feedback, Chromium offline Pele diagrams, interactions, security, graph, model, visual diff, history, feedback, validation, mobile/dark, restricted iframe and mocked GitHub publication')
