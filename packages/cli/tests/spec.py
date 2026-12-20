import json, os, pathlib, subprocess, tempfile
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parents[3]
esk = ['node', str(root/'packages/cli/bin/esk.mjs'), 'spec']
assets = root/'skills/to-spec/assets'
with tempfile.TemporaryDirectory() as directory, sync_playwright() as playwright:
    folder = pathlib.Path(directory)
    browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    page = browser.new_page(viewport={'width':375,'height':812})
    page.set_default_timeout(4500)
    errors,requests = [],[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.on('request',lambda req:requests.append(req.url) if req.url.startswith('http') else None)

    def spec_content():
        # Compare the document the reader sees, ignoring only the optional demo and controls.
        return page.evaluate("""() => {
            const parts = [];
            let demo = false;
            for (const node of document.querySelectorAll('header > *, main > *')) {
                if (node.matches('h2')) demo = node.id === 'prototype';
                if (demo || node.matches('nav,.esk-theme,.esk-visuals')) continue;
                for (const part of node.matches('ol,ul') ? node.children : [node]) {
                    parts.push([part.matches('h2') ? '' : part.id,
                                part.innerText.trim().replace(/\\s+/g,' '),
                                [...part.querySelectorAll('a')].map(a=>a.hash)]);
                }
            }
            return parts;
        }""")

    reference=assets/'spec-template.md'
    subprocess.run([*esk,'render',reference,folder/'reference.html'],check=True)
    page.goto((folder/'reference.html').as_uri())
    expected_content=spec_content()

    def check_document(path):
        page.goto(path.as_uri())
        assert not errors,errors
        assert spec_content()==expected_content
        assert page.locator('aside,textarea,select,#send,.esk-feedback,form').count()==0
        assert page.locator('#R1').is_visible() and page.locator('#AC4').is_visible()
        nav=page.locator('nav.esk-nav')
        assert nav.locator('a').all_text_contents()==page.locator('main > h2').all_text_contents()
        assert nav.locator('a').all_text_contents()[:2]==['概览','UI/UX 演示']
        toggle=page.locator('button.esk-theme')
        assert toggle.locator('svg').count()==1 and page.get_by_role('radio').count()==0
        for width in (375,1280):
            page.set_viewport_size({'width':width,'height':850})
            page.evaluate('scrollTo(0,0)')
            before=toggle.bounding_box()
            nav.get_by_text('UI/UX 演示').click()
            assert abs(nav.bounding_box()['y'])<1
            assert page.locator('#prototype').bounding_box()['y']>=nav.bounding_box()['height']
            assert toggle.bounding_box()==before and before['y']+before['height']<=850
            nav.get_by_text('验收标准',exact=True).click()
            nav.locator('a[href="#acceptance"][aria-current]').wait_for()
            assert page.locator('#acceptance').bounding_box()['y']>=nav.bounding_box()['height']
            for expected,label in [('dark','深色'),('light','浅色'),('light','跟随系统')]:
                toggle.click()
                assert toggle.get_attribute('aria-label').startswith('主题 · '+label)
                assert page.locator('html').get_attribute('data-theme')==expected
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.emulate_media(color_scheme='dark')
        page.wait_for_function('document.documentElement.dataset.theme === "dark"')
        page.emulate_media(color_scheme='light')
        page.wait_for_function('document.documentElement.dataset.theme === "light"')

    page.goto((assets/'interactive-demo-template.html').as_uri())
    assert page.locator('[id^="AC"],article').count()==0
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    tabs=page.locator('#preview button')
    original=['全部','待回复','未读']
    assert tabs.all_text_contents()==original
    tabs.last.click()
    assert tabs.all_text_contents()==['未读','全部','待回复']
    page.click('#reject')
    assert tabs.all_text_contents()==original and '失败' in page.inner_text('#status')
    tabs.last.click()
    page.click('#save')
    tabs.last.click()
    page.click('#reject')
    assert tabs.all_text_contents()==['未读','全部','待回复']
    page.click('#reset')
    assert tabs.all_text_contents()==original

    markdown=folder/'declarative.md'
    rendered=folder/'declarative.html'
    demo=(assets/'simulation.md').read_text()
    template=reference.read_text().replace('## 目标与范围',demo+'\n## 目标与范围').replace('## 验收标准','## 验收标准 {#acceptance}')
    second=template.split('```esk-visual')[1].split('```')[0].replace('save-order','second')
    markdown.write_text(template+'\n```esk-visual'+second+'```\n')
    subprocess.run([*esk,'render',markdown,rendered],check=True)
    check_document(rendered)
    first=page.locator('[data-esk-visual="save-order"]')
    assert first.locator('svg').count()==1 and page.locator('.esk-visuals svg').count()==2
    first.get_by_role('button',name='将未读置顶',exact=True).click()
    first.get_by_role('button',name='明确拒绝',exact=True).click()
    assert '已恢复' in first.locator('[aria-current=true]').inner_text()
    assert page.locator('[data-esk-visual="second"] [aria-current=true]').inner_text()=='全部 → 待回复 → 未读'
    assert page.evaluate('Object.keys(localStorage).every(key=>key==="engineering-skills.spec.theme")')

    revised=folder/'revised.html'
    markdown.write_text(template.replace('修订 1 · 草稿','修订 2 · 已确认').replace('保存失败」','请重新保存」'))
    subprocess.run([*esk,'render',markdown,revised],check=True)
    page.goto(revised.as_uri())
    assert '修订 2 · 已确认' in page.inner_text('header')
    assert '请重新保存' in page.inner_text('#AC4') and '保存失败' not in page.inner_text('#AC4')
    assert page.locator('#AC4 a').get_attribute('href')=='#R2'
    assert page.locator('#Q1').is_visible()
    assert page.locator('[data-esk-visual="save-order"]').count()==1

    # Existing HTML specs can declare diagrams with top-level fields.
    node={'id':'a','title':'Send','detail':'Send a message','layer':0}
    second={'id':'b','title':'Receive','detail':'Receive a message','layer':1}
    visuals={
        'flow':{'nodes':[node,second],'edges':[{'from':'a','to':'b','label':'deliver'}]},
        'architecture':{'nodes':[node,second],'edges':[{'from':'a','to':'b','label':'call','change':'added'}]},
        'sequence':{'participants':['Client','Server'],'messages':[{'from':'Client','to':'Server','label':'Send','detail':'Send a message'}]},
        'simulation':{'initial':'a','states':[{'id':'a','label':'Ready'},{'id':'b','label':'Done'}],'transitions':[{'from':'a','to':'b','event':'Send','explanation':'The message is sent'}]},
    }
    extra='<script type="application/json" data-esk-visuals>'+json.dumps(visuals)+'</script>'
    source=folder/'handwritten.html'
    source.write_text((folder/'reference.html').read_text().replace('</main>',extra+'</main>').replace('lang="zh-CN"','lang="en"'))
    subprocess.run([*esk,'enhance',source,'--in-place'],check=True)
    page.goto(source.as_uri())
    assert page.locator('.esk-visuals svg').count()==4
    assert 'Follow system' in page.locator('.esk-theme').get_attribute('aria-label')
    simple=folder/'copy.md'
    simple.write_text('# 修改按钮文字\n\n修订 1\n\n## 概览\n\n调整提示。\n\n## 需求\n### R1 更新文案\n\n## 验收标准\n- AC1 [R1](#R1) 显示新文案。')
    subprocess.run([*esk,'render',simple,folder/'copy.html','--locale','en'],check=True)
    page.goto((folder/'copy.html').as_uri())
    assert 'Follow system' in page.locator('.esk-theme').get_attribute('aria-label')
    assert page.locator('nav a').all_text_contents()==['概览','需求','验收标准']
    assert page.locator('figure,.esk-visuals').count()==0
    assert not errors and not requests,(errors,requests)
    browser.close()
    print('PASS: offline spec demos, order preview, save/revert/reset, themes, mobile, local diagrams, no feedback forms')
