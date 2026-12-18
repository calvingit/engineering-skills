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
    choices = page.locator('.esk-choice option')
    assert choices.evaluate_all('options => options.map(option => option.value)') == ['', 'A', '1', 'C']
    assert '恢复原顺序' in choices.nth(1).inner_text()
    assert '允许重试' in choices.nth(2).inner_text()
    assert page.input_value('.esk-choice') == ''
    initial = json.loads(page.input_value('[aria-label="反馈 JSON"]'))
    assert initial['documentId'] != hashlib.sha256(source.read_bytes()).hexdigest()
    page.select_option('[aria-label="评审结论"]', 'confirm')
    assert page.input_value('[aria-label="评审结论"]') == 'feedback'
    page.click('#move')
    page.click('#reject')
    assert '失败' in page.inner_text('#preview')
    page.fill('[aria-label="整体意见"]','offline')
    page.reload()
    assert page.input_value('[aria-label="整体意见"]')=='offline'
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
            page.locator('#R1 summary').click()
            page.select_option('[aria-label="R1 决策"]','revise')
            page.fill('[aria-label="R1 意见"]','测试 </script>')
            page.select_option('[aria-label="Q1 选择"]','1')
            page.get_by_text('草稿已自动保存到本机。').wait_for()
            page.reload()
            assert page.input_value('[aria-label="R1 意见"]')=='测试 </script>'
            page.select_option('[aria-label="评审结论"]','confirm')
            assert page.input_value('[aria-label="评审结论"]')=='feedback'
            page.click('#send')
            stdout,stderr=server.communicate(timeout=6)
            result=json.loads(stdout)
            assert result==json.loads((folder/'offline.feedback.json').read_text())
            assert result['items'][0]['action']=='revise' and result['answers']==[{'id':'Q1','choice':'1'}]
            assert not errors,errors
        finally:
            if server.poll() is None: server.terminate()
    browser.close()
    print('PASS: spec prototype, diagrams, offline drafts, decisions, conflict with confirmation and HTTP feedback')
