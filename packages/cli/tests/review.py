"""Markdown-driven interactive review tests, including offline browser and mocked publication."""
import json
import os
import pathlib
import re
import subprocess
import tempfile

from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parents[3]
cli = root / 'packages/cli'
esk = ['node', str(cli / 'bin/esk.mjs'), 'review']
example_path = root / 'skills/code-review/assets/example.md'
example = example_path.read_text()


def run(script, *argv, ok=True, env=None):
    proc = subprocess.run([*esk, script, *map(str, argv)], capture_output=True, text=True, env=env)
    assert (proc.returncode == 0) == ok, (script, proc.stdout, proc.stderr)
    return proc.stdout if ok else proc.stderr


def save(path, text):
    path.write_text(text)
    return path


def without_finding(markdown, finding_id, next_id=None):
    start = markdown.index(f'### {finding_id}')
    if next_id:
        end = markdown.index(f'### {next_id}', start)
        return markdown[:start] + markdown[end:]
    return markdown[:start].rstrip() + '\n'


with tempfile.TemporaryDirectory() as directory, sync_playwright() as playwright:
    tmp = pathlib.Path(directory)
    browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'))
    page = browser.new_page(viewport={'width': 1280, 'height': 980})
    page.set_default_timeout(4500)
    errors, network = [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda request: network.append(request.url) if request.url.startswith('http') else None)

    digest = run('validate', example_path).strip()
    assert re.fullmatch(r'[0-9a-f]{64}', digest)
    rendered = tmp / 'review.html'
    run('render', example_path, rendered)
    page.goto(rendered.as_uri())
    assert not errors and not network, (errors, network)
    assert page.locator('h1').inner_text() == '消息发送与超时重试'
    assert page.locator('form,textarea,#decision,#send,.esk-feedback').count() == 0
    assert page.locator('select').count() == 1

    nav = page.locator('nav.esk-nav')
    assert nav.locator('a').all_text_contents() == ['审查概览', '审查发现', '待澄清事项', '行为变化', '验证结果', '限制', '代码导读']
    overview = page.locator('#overview').inner_text()
    assert '重试时换了消息编号' in overview and '会话页的消息预览' in overview
    assert '1 个阻塞问题 · 1 个非阻塞问题' in overview and '尚无通过记录的必需检查：1 项' in overview
    assert '要求修改' in overview
    cards = page.locator('#items > article')
    assert [cards.nth(i).get_attribute('id') for i in range(cards.count())] == ['finding-F-001', 'finding-F-002']
    first = page.locator('#finding-F-001')
    first_text = first.text_content()
    for expected in ['触发条件', '影响', '阻塞理由', '证据与反例', '证据', '反证与限制', '建议方向', '重试是正常的失败恢复操作', '本地队列保留首次发送的编号']:
        assert expected in first_text, expected
    page.select_option('#filter', 'blocking')
    assert page.locator('#items > article:visible').count() == 1
    page.select_option('#filter', 'nonblocking')
    assert page.locator('#items > article:visible').count() == 1
    page.select_option('#filter', 'all')
    assert '跨请求去重' in page.locator('#unknowns').inner_text()
    assert '先在会话里显示「发送中」' in page.locator('#behavior').inner_text()
    assert '不能作为合并或发布授权' in page.locator('#limitations').inner_text()
    assert page.locator('#checks details').count() == 2
    assert '未执行' in page.locator('#checks').inner_text()
    assert page.locator('#tour details').count() == 2

    def review_content():
        return page.evaluate('''() => {
            const doc = document.querySelector('main').cloneNode(true);
            doc.querySelectorAll('[id^="esk-visual-"]').forEach(node => node.remove());
            return [...doc.querySelectorAll('section,article')].map(node => [node.id,node.textContent.trim()]);
        }''')

    expected = review_content()
    plain = tmp / 'plain.html'
    run('render', example_path.with_name('review-template.md'), plain)
    page.goto(plain.as_uri())
    assert review_content() == expected
    assert not page.locator('[id^="esk-visual-"]').count()
    page.goto(rendered.as_uri())
    sim = page.locator('#finding-F-001 #esk-visual-retry')
    assert sim.locator('svg').count() == 1
    assert page.locator('main > #esk-visual-retry').count() == 0
    assert sim.locator('[aria-current=true]').inner_text() == '等待发送'
    for event in ['发送 A', '回执丢失', '换编号 B 重试']:
        sim.get_by_role('button', name=event, exact=True).click()
    assert sim.locator('[aria-current=true]').inner_text() == '两条消息'
    sim.get_by_role('button', name='重置', exact=True).click()
    for event in ['发送 A', '回执丢失', '沿用 A 重试']:
        sim.get_by_role('button', name=event, exact=True).click()
    assert sim.locator('[aria-current=true]').inner_text() == '一条消息'
    assert sim.locator('ol li').count() == 3

    nav.get_by_text('审查发现', exact=True).click()
    assert abs(nav.bounding_box()['y']) < 1
    assert page.locator('#findings').bounding_box()['y'] >= nav.bounding_box()['height']
    toggle = page.locator('button.esk-theme')
    assert toggle.locator('svg').count() == 1 and page.get_by_role('radio').count() == 0
    for expected, label in [('dark', '深色'), ('light', '浅色'), ('light', '跟随系统')]:
        toggle.click()
        assert toggle.get_attribute('aria-label').startswith('主题 · ' + label)
        assert page.locator('html').get_attribute('data-theme') == expected
    for width in (1280, 390):
        page.set_viewport_size({'width': width, 'height': 844})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')

    # Invalid Markdown is rejected without rewriting the source.
    invalid_cases = [
        example.replace('schemaVersion: 1', 'schemaVersion: 2'),
        example.replace('locale: zh-CN', 'locale: fr'),
        example.replace('**审查结论：** REQUEST CHANGES', '**审查结论：** APPROVE'),
        example.replace('- **严重程度：** high', '- **严重程度：** enormous'),
        example.replace('- **阻塞：** true', '- **阻塞：** maybe'),
        example.replace('- **状态：** NOT RUN', '- **状态：** OK'),
        example.replace('## 限制', '## 未知章节\n\n内容\n\n## 限制'),
        example.replace('### F-002', '### F-001'),
        example.replace('## 限制', '## 限制\n\n<script>alert(1)</script>\n'),
        example.replace('- **阻塞理由：** 重试是正常的失败恢复操作，却会造成用户可见的重复消息，属于本次改动引入的数据完整性问题。\n', ''),
        example + '\n## 交互式演示\n\n```esk-visual\n{"id":"bad","type":"simulation","data":{},"relatedFinding":"F-999"}\n```\n',
        example.replace('## 限制', '## 复审\n\n### F-001\n\n- **状态：** risk_confirmed\n- **证据：** 接受风险。\n\n## 限制'),
    ]
    for index, content in enumerate(invalid_cases):
        source = save(tmp / f'invalid-{index}.md', content)
        assert run('validate', source, ok=False).strip()
        assert run('render', source, tmp / f'invalid-{index}.html', ok=False).strip()
        assert source.read_text() == content
    json_input = save(tmp / 'json-input.json', example)
    assert 'Markdown' in run('validate', json_input, ok=False)
    json_input.unlink()

    # Markdown remains the sole review source; compare writes history back into Markdown.
    previous = save(tmp / 'previous.md', example.replace('b' * 40, 'c' * 40).split('### F-002')[0].rstrip() + '\n')
    current = save(tmp / 'current.md', example + '\n## 复审\n\n### F-001\n\n- **状态：** still_present\n- **证据：** 回执丢失后仍重新分配 B。\n')
    history_md = tmp / 'history.md'
    run('compare', previous, current, history_md)
    generated = history_md.read_text()
    assert '## 审查历史' in generated and '未重新发现' not in generated
    assert 'F-001 · 无变化' in generated and 'F-002 · 新增' in generated
    assert '复验结果 · 仍然存在 · 回执丢失后仍重新分配 B。' in generated
    assert '<!-- esk-review-history' in generated
    assert not list(tmp.glob('*.json'))
    run('validate', history_md)
    history_html = tmp / 'history.html'
    run('render', history_md, history_html)
    page.goto(history_html.as_uri())
    assert page.locator('nav a').all_text_contents()[-1] == '审查历史'
    history_text = page.locator('#history').inner_text()
    for expected in ['要求修改', 'F-001', '无变化', '复验结果', '仍然存在', '回执丢失后仍重新分配 B。', 'F-002', '新增']:
        assert expected in history_text, expected
    assert not errors and not network, (errors, network)

    # A prior finding that disappears is not reported as resolved without recheck evidence.
    later_source = example.replace('verdict: REQUEST CHANGES', 'verdict: INCONCLUSIVE').replace('**审查结论：** REQUEST CHANGES', '**审查结论：** INCONCLUSIVE')
    later_source = without_finding(later_source, 'F-001', 'F-002')
    later = save(tmp / 'later.md', later_source)
    later_history = tmp / 'later-history.md'
    run('compare', previous, later, later_history)
    later_text = later_history.read_text()
    assert 'F-001' in later_text and '本轮未报告' in later_text and '未复验' in later_text
    run('render', later_history, tmp / 'later-history.html')
    page.goto((tmp / 'later-history.html').as_uri())
    assert page.locator('#finding-F-001').count() == 0
    assert page.locator('#finding-F-002').is_visible()
    assert '暂无法下结论' in page.locator('#verdict').inner_text()
    assert '本轮未报告' in page.locator('#history').inner_text()
    assert '未复验' in page.locator('#history').inner_text()

    # Recheck evidence must agree with whether the finding remains, and current cannot already contain history.
    bad_current = save(tmp / 'bad-current.md', current.read_text().replace('**状态：** still_present', '**状态：** resolved'))
    assert run('compare', previous, bad_current, tmp / 'bad-history.md', ok=False).strip()
    assert run('compare', previous, history_md, tmp / 'duplicate-history.md', ok=False).strip()
    assert run('compare', previous, current, tmp / 'bad-history.json', ok=False).strip()
    assert run('compare', previous, current, tmp / 'removed-option.md', '--checks', tmp / 'checks.json', ok=False).strip()

    # Hostile plain text stays text; rendered Markdown fields are sanitized before embedding.
    hostile_title = example.replace('# 消息发送与超时重试', '# Literal "&quot; </script><script>window.injected=1</script>')
    hostile_path = save(tmp / 'hostile-title.md', hostile_title)
    hostile_html = tmp / 'hostile-title.html'
    run('render', hostile_path, hostile_html)
    page.goto(hostile_html.as_uri())
    assert page.locator('h1').inner_text() == 'Literal "&quot; </script><script>window.injected=1</script>'
    assert not page.evaluate('Boolean(window.injected)')
    hostile_label = example.replace('"label": "客户端超时"', '"label": "初始 <img src=x onerror=window.injected=1>"')
    run('render', save(tmp / 'hostile-label.md', hostile_label), tmp / 'hostile-label.html')
    page.goto((tmp / 'hostile-label.html').as_uri())
    assert not page.evaluate('Boolean(window.injected)')
    assert '初始 <img src=x onerror=window.injected=1>' in page.locator('#finding-F-001').text_content()
    hostile_inline = example.replace('服务端已经保存消息 A，但回执', '<img src=x onerror=window.injected=1> 服务端已经保存消息 A，但回执')
    run('render', save(tmp / 'hostile-inline.md', hostile_inline), tmp / 'hostile-inline.html')
    page.goto((tmp / 'hostile-inline.html').as_uri())
    assert not page.evaluate('Boolean(window.injected)')
    assert '<img src=x onerror=window.injected=1>' in page.locator('#finding-F-001').text_content()

    # Publication is dry-run by default with a mock, and only works for non-demo matching reports.
    pr = 'https://github.com/example/im-client/pull/1'
    assert run('publish', example_path, pr, '--dry-run', ok=False).strip()
    real = save(tmp / 'real.md', example.replace('demo: true\n', ''))
    dry = json.loads(run('publish', real, pr, '--dry-run'))
    assert re.fullmatch(r'[0-9a-f]{64}', dry['reportId']) and dry['verifiedRemote'] is False
    gh = tmp / 'gh'
    gh.write_text('#!/usr/bin/env python3\nimport json, os, pathlib, sys\na=sys.argv[1:]\nif a[:2]==["pr","view"]: print(json.dumps({"headRefOid":os.environ["MOCK_HEAD"],"url":a[2]}))\nelse:\n assert a[:2]==["pr-artifact","publish"] and pathlib.Path(a[3]).is_file()\n pathlib.Path(os.environ["MOCK_LOG"]).with_suffix(".html").write_bytes(pathlib.Path(a[3]).read_bytes())\n pathlib.Path(os.environ["MOCK_LOG"]).write_text(json.dumps(a))\n print("mock publication")\n')
    gh.chmod(0o755)
    log = tmp / 'gh-log.json'
    env = {**os.environ, 'PATH': str(tmp) + os.pathsep + os.environ['PATH'], 'MOCK_HEAD': 'b' * 40, 'MOCK_LOG': str(log)}
    run('publish', real, pr, env=env)
    assert json.loads(log.read_text())[-4:] == ['--name', 'code-review-report', '--commit', 'b' * 40]
    published = log.with_suffix('.html').read_text()
    assert 'sandbox="allow-scripts"' in published and 'srcdoc=' in published
    log.unlink()
    env['MOCK_HEAD'] = '0' * 40
    assert run('publish', real, pr, env=env, ok=False).strip()
    assert not log.exists()

    assert not errors, errors
    browser.close()
    print('PASS: Markdown review, aligned findings, interactive simulation, themes, navigation, responses, rechecks, history, validation and mocked publication')
