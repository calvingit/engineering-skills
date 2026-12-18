import hashlib, json, os, pathlib, subprocess, tempfile
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parents[3]
esk = ['node', str(root/'packages/cli/bin/esk.mjs'), 'spec']
with tempfile.TemporaryDirectory() as directory, sync_playwright() as playwright:
    folder = pathlib.Path(directory)
    source = folder/'task.html'
    offline = folder/'offline.html'
    html = (root/'skills/to-html-spec/assets/spec-template.html').read_text()
    example = json.loads((root/'skills/interactive-review/example.json').read_text())
    visuals = {key:example[key] for key in ['flow','sequence','simulation','architecture']}
    extras = '<script type="application/json" data-esk-visuals>'+json.dumps(visuals)+'</script>'
    html = html.replace('data-question="Q1"', 'data-question = "Q1"')
    html = html.replace('data-choice="A"', 'data-choice = "A"').replace('data-choice="B"', 'data-choice=1')
    source.write_text(html.replace('</main>',extras+'</main>'))
    subprocess.run([*esk,'enhance',source,'--output',offline],check=True)
    browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    page = browser.new_page(viewport={'width':375,'height':812})
    page.set_default_timeout(4500)
    errors = []
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto(offline.as_uri())
    assert not errors, errors
    assert page.locator('.esk-visuals svg').count()==4
    assert page.locator('#send').count()==0
    assert page.locator('html').get_attribute('lang') == 'zh-CN'
    assert page.get_by_role('radio',name='跟随系统').is_checked()
    for viewport in [{'width':1280,'height':1000},{'width':375,'height':812}]:
        page.set_viewport_size(viewport)
        for theme,label in [('dark','深色'),('light','浅色'),('system','跟随系统')]:
            page.get_by_role('radio',name=label,exact=True).check()
            expected = 'dark' if theme == 'dark' else 'light'
            assert page.locator('html').get_attribute('data-theme') == expected
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.get_by_role('radio',name='深色',exact=True).check()
    page.reload()
    assert page.get_by_role('radio',name='深色',exact=True).is_checked()
    page.get_by_role('radio',name='跟随系统',exact=True).check()
    page.emulate_media(color_scheme='dark')
    page.wait_for_function('document.documentElement.dataset.theme === "dark"')
    page.emulate_media(color_scheme='light')
    page.wait_for_function('document.documentElement.dataset.theme === "light"')
    choices = page.locator('.esk-choice option')
    assert choices.evaluate_all('options => options.map(option => option.value)') == ['', 'A', '1', 'C']
    assert '恢复原顺序' in choices.nth(1).inner_text()
    assert '允许重试' in choices.nth(2).inner_text()
    assert page.input_value('.esk-choice') == ''
    initial = json.loads(page.input_value('[aria-label="反馈 JSON"]'))
    assert initial['schemaVersion'] == 2 and initial['locale'] == 'zh-CN'
    assert initial['answers'] == [{'id':'Q1','type':'choice','choice':''},{'id':'Q2','type':'text','text':''}]
    assert initial['documentId'] != hashlib.sha256(source.read_bytes()).hexdigest()
    page.select_option('[aria-label="评审结论"]', 'confirm')
    assert page.input_value('[aria-label="评审结论"]') == 'feedback'
    page.click('#move')
    page.click('#reject')
    assert '失败' in page.inner_text('#preview')
    page.fill('[aria-label="整体意见"]','offline')
    page.fill('[aria-label="Q2 回答"]','夜班客服\n</script>')
    page.reload()
    assert page.input_value('[aria-label="整体意见"]')=='offline'
    assert page.input_value('[aria-label="Q2 回答"]')=='夜班客服\n</script>'
    page.select_option('[aria-label="Q1 选择"]','A')
    page.fill('[aria-label="Q2 回答"]','')
    page.select_option('[aria-label="评审结论"]','confirm')
    assert page.input_value('[aria-label="评审结论"]') == 'confirm'
    english_source=folder/'english.html'
    english_source.write_text('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Sorting</title></head><body><header><h1>Sorting</h1><p class="meta">Revision 1 · Draft</p></header><main><article id="R1"><h2>R1 Save order</h2><p>Keep the order after reopening.</p></article><p id="AC1"><a href="#R1">R1</a> Reopen and check the order.</p><section data-question="Q1" data-question-type="text" data-required="true"><p>Describe your workflow.</p></section></main></body></html>')
    english=folder/'english-offline.html'
    subprocess.run([*esk,'enhance',english_source,'--output',english],check=True)
    english_page=browser.new_page(locale='zh-CN',viewport={'width':375,'height':812})
    english_page.on('pageerror',lambda error:errors.append(str(error)))
    english_page.goto(english.as_uri())
    assert english_page.locator('html').get_attribute('lang') == 'en'
    assert english_page.get_by_role('heading',name='Specification feedback').count()==1
    assert english_page.locator('[aria-label="Q1 answer"]').count()==1
    assert english_page.get_by_role('radio',name='Follow system').is_checked()
    english_page.fill('[aria-label="Q1 answer"]',' \n\t')
    english_page.select_option('[aria-label="Review outcome"]','confirm')
    assert english_page.input_value('[aria-label="Review outcome"]') == 'feedback'
    english_page.fill('[aria-label="Q1 answer"]','Night shift')
    english_page.select_option('[aria-label="Review outcome"]','confirm')
    assert english_page.input_value('[aria-label="Review outcome"]') == 'confirm'
    assert '规格评审' not in english_page.inner_text('body')
    assert english_page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    wrong_draft=json.loads(english_page.input_value('[aria-label="Feedback JSON"]'))
    original_id=wrong_draft['documentId']
    wrong_draft['documentId']='another revision'
    english_page.evaluate('([key,value])=>localStorage.setItem(key,value)',['esk.spec.'+original_id,json.dumps(wrong_draft)])
    english_page.reload()
    assert english_page.input_value('[aria-label="Q1 answer"]')==''
    assert 'Draft could not be restored' in english_page.inner_text('body')
    english_page.close()
    legacy_source=folder/'legacy.html'
    legacy_source.write_text(html.replace(' data-question-type="choice"','').replace(' data-required="true"','').replace('<section data-question="Q2" data-question-type="text" data-required="false">','<section id="legacy-note">'))
    legacy=folder/'legacy-offline.html'
    subprocess.run([*esk,'enhance',legacy_source,'--output',legacy],check=True)
    legacy_page=browser.new_page()
    legacy_page.on('pageerror',lambda error:errors.append(str(error)))
    legacy_page.goto(legacy.as_uri())
    assert json.loads(legacy_page.input_value('[aria-label="反馈 JSON"]'))['schemaVersion']==1
    legacy_page.select_option('[aria-label="Q1 选择"]','1')
    assert json.loads(legacy_page.input_value('[aria-label="反馈 JSON"]'))['answers']==[{'id':'Q1','choice':'1'}]
    legacy_page.close()
    restricted=browser.new_page()
    restricted.add_init_script('Storage.prototype.getItem = Storage.prototype.setItem = function(){throw new DOMException("Blocked", "SecurityError")}; Object.defineProperty(navigator,"clipboard",{value:undefined});')
    restricted.on('pageerror',lambda error:errors.append(str(error)))
    restricted.goto(english.as_uri())
    restricted.get_by_role('radio',name='Dark',exact=True).check()
    assert restricted.locator('html').get_attribute('data-theme') == 'dark'
    assert 'preference could not be saved' in restricted.inner_text('body')
    restricted.fill('[aria-label="Q1 answer"]','Preserve this answer')
    restricted.get_by_role('button',name='Copy feedback',exact=True).click()
    assert restricted.locator('[aria-label="Feedback JSON"]').is_visible()
    assert json.loads(restricted.input_value('[aria-label="Feedback JSON"]'))['answers'][0]['text']=='Preserve this answer'
    restricted.close()
    with subprocess.Popen([*esk,'serve',offline,'--no-open'],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True) as server:
        try:
            url=server.stderr.readline().strip()
            page.goto(url)
            pending = json.loads(page.input_value('[aria-label="反馈 JSON"]'))
            assert pending['documentId'] == initial['documentId']
            response = page.request.post(url+'feedback',data=dict(pending,outcome='confirm'),
                headers={'Origin':page.evaluate('location.origin'),'If-Match':'"0"'})
            assert response.status == 400
            assert not (folder/'offline.feedback.json').exists()
            stale=browser.new_page()
            stale.goto(url)
            page.locator('#R1 summary').click()
            page.select_option('[aria-label="R1 决策"]','revise')
            page.fill('[aria-label="R1 意见"]','测试 </script>')
            page.select_option('[aria-label="Q1 选择"]','1')
            page.fill('[aria-label="Q2 回答"]','本机输入\n</script>')
            page.get_by_text('草稿已自动保存到本机。').wait_for()
            draft_file=next(folder.glob('offline.*.draft.json'))
            assert draft_file.stat().st_mode & 0o077 == 0
            stale.fill('[aria-label="整体意见"]','stale')
            stale.get_by_text('其他页面已保存新版草稿。请先复制本页反馈，再刷新核对最新草稿。').wait_for()
            assert stale.locator('#send').is_disabled()
            assert stale.input_value('[aria-label="整体意见"]') == 'stale'
            stale.close()
            page.reload()
            assert page.input_value('[aria-label="R1 意见"]')=='测试 </script>'
            assert page.input_value('[aria-label="Q2 回答"]')=='本机输入\n</script>'
            page.select_option('[aria-label="评审结论"]','confirm')
            assert page.input_value('[aria-label="评审结论"]')=='feedback'
            page.route('**/feedback',lambda route:route.abort())
            page.click('#send')
            page.get_by_role('button',name='重试',exact=True).wait_for()
            assert '无法确认是否送达' in page.inner_text('body')
            assert page.input_value('[aria-label="Q2 回答"]')=='本机输入\n</script>'
            assert not (folder/'offline.feedback.json').exists()
            page.unroute('**/feedback')
            page.route('**/feedback',lambda route:route.fulfill(status=500))
            page.click('#send')
            page.get_by_role('button',name='重试',exact=True).wait_for()
            assert page.input_value('[aria-label="Q2 回答"]')=='本机输入\n</script>'
            assert page.locator('[aria-label="Q2 回答"]').is_enabled()
            assert not (folder/'offline.feedback.json').exists()
            page.unroute('**/feedback')
            page.click('#send')
            stdout,stderr=server.communicate(timeout=6)
            result=json.loads(stdout)
            assert result==json.loads((folder/'offline.feedback.json').read_text())
            assert result['items'][0]['action']=='revise' and result['answers']==[{'id':'Q1','type':'choice','choice':'1'},{'id':'Q2','type':'text','text':'本机输入\n</script>'}]
            page.get_by_role('button',name='✓ 已发送',exact=True).wait_for()
            assert page.locator('#send').is_disabled()
            assert page.locator('[aria-label="Q2 回答"]').is_disabled()
            assert page.get_by_role('button',name='复制反馈',exact=True).is_enabled()
            assert page.get_by_role('radio',name='深色',exact=True).is_enabled()
            assert '本次会话已结束' in page.inner_text('body')
            assert page.locator('#R1').is_visible()
            assert not draft_file.exists()
            assert not errors,errors
        finally:
            if server.poll() is None: server.terminate()
    with subprocess.Popen([*esk,'serve',english,'--no-open'],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True) as server:
        try:
            url=server.stderr.readline().strip()
            english_live=browser.new_page()
            english_live.on('pageerror',lambda error:errors.append(str(error)))
            english_live.goto(url)
            english_live.fill('[aria-label="Q1 answer"]','Night shift\nTeam A')
            english_live.select_option('[aria-label="Review outcome"]','confirm')
            english_live.get_by_role('button',name='Send feedback',exact=True).click()
            stdout,stderr=server.communicate(timeout=6)
            result=json.loads(stdout)
            assert result['locale']=='en' and result['outcome']=='confirm'
            assert result['answers']==[{'id':'Q1','type':'text','text':'Night shift\nTeam A'}]
            english_live.get_by_role('button',name='✓ Sent',exact=True).wait_for()
            assert 'This session has ended' in english_live.inner_text('body')
            english_live.close()
        finally:
            if server.poll() is None: server.terminate()
    assert not errors,errors
    browser.close()
    print('PASS: bilingual spec, themes, responsive layout, typed questions, drafts, conflicts, retries and completed feedback')
